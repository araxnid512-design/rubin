package ru.livebook.core

import ru.livebook.core.db.Db
import ru.livebook.core.game.GameOrchestrator
import ru.livebook.core.game.SaveRepository
import ru.livebook.core.importer.BookImporter
import ru.livebook.core.llm.GameSettings
import ru.livebook.core.llm.LlamaLlm
import ru.livebook.core.lore.BookRepository
import ru.livebook.core.model.Text
import java.io.File
import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertTrue

/** Партия в книгу-игру с НАСТОЯЩЕЙ моделью: правила и кубики решают исход, модель пишет параграфы. Запуск — как у RealLlmIT. */
class GamebookLlmIT {
    private val CTX = System.getenv("LIVEBOOK_CTX")?.toIntOrNull() ?: 4096
    @Test fun playGamebookWithRealModel() {
        val path = System.getenv("LIVEBOOK_MODEL")?.takeIf { File(it).exists() && System.getenv("LIVEBOOK_NATIVE_DIR") != null } ?: return println("GamebookLlmIT пропущен")
        val llm = LlamaLlm(path, CTX, 4); llm.configureThreads(4, false)
        val db = Db(":memory:"); val books = BookRepository(db); val saves = SaveRepository(db)
        val game = GameOrchestrator(books, saves) { llm }
        // LIVEBOOK_BOOK — другая книга (например, sample/zamok_voronya_skala.txt), LIVEBOOK_HERO и LIVEBOOK_ROLE — герой.
        val bookFile = System.getenv("LIVEBOOK_BOOK")?.let { File(it) }?.takeIf { it.exists() }
        val bookId = books.addBook(if (bookFile != null) BookImporter.import(bookFile.name, bookFile.readBytes()) else BookImporter.import("vorota_mha.txt", Fixtures.sampleBytes)); books.indexBook(bookId)
        val heroName = System.getenv("LIVEBOOK_HERO") ?: "Арсений"; val heroRole = System.getenv("LIVEBOOK_ROLE") ?: "странник"
        // LIVEBOOK_AHEAD=1 — между ходами модель пишет страницы за кнопками (как в приложении, пока игрок читает).
        val ahead = System.getenv("LIVEBOOK_AHEAD") == "1"
        var cachedTurns = 0; var bgMs = 0.0
        val rng = Random(20261127)
        // LIVEBOOK_LENGTH — длина приключения: 0 короткое, 1 обычное (по умолчанию), 2 длинное.
        val length = System.getenv("LIVEBOOK_LENGTH")?.toIntOrNull() ?: 1
        val g = game.newGame(bookId, heroName, heroRole, "canon", true, gamebook = true, rng = rng, length = length)
        val sb = StringBuilder("# Книга-игра с настоящей моделью (${llm.meta("general.name")}, настольная машина)\n\n")
        val s0 = saves.state(g)!!
        sb.append("Герой: ${s0.hero.name}. Ловкость ${s0.gamebook!!.skill}, Сила ${s0.hero.hp}, Удача ${s0.gamebook!!.luck}. Цель: ${s0.quests.firstOrNull()?.title}. Заперто: ${s0.lockedLocations}.\n\n")
        val settings = GameSettings(seed = 99, ahead = ahead, length = length)
        val filtered = ArrayList<String>()
        val texts = ArrayList<String>(); val times = ArrayList<Double>(); var fallbacks = 0; var turns = 0; var rounds = 0
        // story — страницы вне боя (раунды боя намеренно общие: одинаковый исход раунда открывает ту же страницу); waits — сколько игрок ждал страницу.
        val story = ArrayList<String>(); val waits = ArrayList<Double>()
        var choice = "start"
        val maxTurns = System.getenv("LIVEBOOK_TURNS")?.toIntOrNull() ?: 40
        while (turns < maxTurns) {
            val before = saves.state(g)!!.gamebook!!
            val label = before.choices.firstOrNull { it.id == choice }?.label ?: "Начало"
            val tw = System.nanoTime()
            // Со страницами наперёд кубики бросаются как в приложении — заранее известными для каждого выбора.
            val r = game.gamebookTurn(g, choice, settings, rng = if (ahead) null else rng)
            waits += (System.nanoTime() - tw) / 1e6
            turns++
            val gb = r.state.gamebook!!
            if (r.cached) cachedTurns++
            filtered += r.filtered
            if (r.kind == "fallback") fallbacks++ else if (r.kind == "rules") rounds++ else { texts += r.narrative; r.stats?.let { times += it.totalMs }; if (before.combat == null) story += r.narrative }
            sb.append("**§${gb.para}. $label**\n\n${r.narrative}\n\n")
            if (r.notes.firstOrNull().orEmpty().isNotEmpty()) sb.append("_${r.notes.first()}_\n\n")
            if (r.beat.isNotEmpty()) sb.append("_(зацепка от режиссёра: ${r.beat.take(100)})_\n\n")
            assertTrue(!r.narrative.contains("ИТОГ") && r.narrative.count { it in 'а'..'я' } > 10, r.narrative)
            assertTrue(r.state.hero.hp >= 0 && r.state.hero.gold >= 0)
            val tb = System.nanoTime(); game.betweenTurns(g, settings); bgMs += (System.nanoTime() - tb) / 1e6
            if (gb.dead || gb.won) break
            val cs = gb.choices; val st = r.state
            // Та же стратегия, что у бота в тесте логики (LongerStoryTest): осторожный игрок, поручения берёт и выполняет.
            val errandPlace = gb.errands.firstOrNull { it.kind == "visit" && it.status == "active" }?.target
            val errandWho = gb.errands.firstOrNull { it.kind == "deliver" && it.status == "active" }?.let { e -> st.findNpc(e.target)?.lastSeen }
            val giverAt = gb.errands.firstOrNull { it.status == "done" }?.let { e -> st.findNpc(e.giver)?.lastSeen }
            choice = (cs.firstOrNull { it.kind == "flee" && st.hero.hp <= 6 } ?: cs.firstOrNull { it.kind == "strike" } ?: cs.firstOrNull { it.kind == "eat" }
                ?: cs.firstOrNull { it.kind == "buy" && gb.provisions < 2 }
                ?: cs.firstOrNull { it.kind == "report" } ?: cs.firstOrNull { it.kind == "deliver" } ?: cs.firstOrNull { it.kind == "talk" && it.label.startsWith("Расспросить") }
                ?: cs.firstOrNull { it.kind == "errand" } ?: cs.firstOrNull { it.kind == "search" } ?: cs.firstOrNull { it.label.startsWith("Открыть ключом") }
                ?: listOfNotNull(giverAt, errandWho, errandPlace).firstNotNullOfOrNull { t -> cs.firstOrNull { it.kind == "go" && it.target == t } }
                ?: cs.firstOrNull { it.kind == "go" && !it.label.contains("заперто") && it.target !in gb.visited }
                ?: cs.firstOrNull { it.kind == "wait" } ?: cs.firstOrNull { it.kind == "go" && !it.label.contains("заперто") } ?: cs.first()).id
        }
        val s = saves.state(g)!!; val gb = s.gamebook!!
        sb.append("## Итог\n\n- Параграфов: ${gb.para}; исход: ${if (gb.won) "финал, цель достигнута" else if (gb.dead) "герой погиб" else "партия не закончена за $turns ходов"}\n")
        sb.append("- Параграфов от модели: ${texts.size}, из них разных: ${texts.distinct().size}; раундов боя, описанных правилами без модели: $rounds; заменено сухой записью из-за сбоя модели: $fallbacks\n")
        sb.append("- Среднее время параграфа: ${if (times.isEmpty()) 0 else times.average().toInt()} мс, максимум ${times.maxOrNull()?.toInt() ?: 0} мс (только страницы, которые писались при ходе)\n")
        sb.append("- Сколько игрок ждал страницу после выбора: в среднем ${(waits.average() / 1000).toInt()} с, дольше всего ${(waits.max() / 1000).toInt()} с\n")
        sb.append("- Страниц, открытых готовыми: $cachedTurns из $turns; работа фона между ходами: ${(bgMs / 1000).toInt()} с всего, ${(bgMs / turns / 1000).toInt()} с в среднем на ход (страницы наперёд=${if (ahead) "да" else "нет"})\n")
        sb.append("- Описаний мест и портретов: ${books.loreTextCount(bookId)}; средняя длина страницы с описаниями: ${texts.map { it.length }.average().toInt()} знаков\n")
        sb.append("- Лист героя: Ловкость ${gb.skill}, Сила ${s.hero.hp}/${s.hero.maxHp}, Удача ${gb.luck}/${gb.luckMax}, припасы ${gb.provisions}, монеты ${s.hero.gold}, побед ${gb.kills}\n")
        sb.append("- Вещи: ${s.inventory.joinToString { it.name }}; посещено мест: ${gb.visited.joinToString()}\n- Журнал: ${s.journal.joinToString(" | ")}\n")
        sb.append("- Длина приключения: $length; поручений взято ${gb.errands.size}, выполнено ${gb.errands.count { it.status == "rewarded" }}\n")
        sb.append("- Вырезано предложений проверками: ${filtered.size}${if (filtered.isEmpty()) "" else " (" + filtered.groupingBy { it.substringBefore(":") }.eachCount().entries.joinToString { "${it.key} — ${it.value}" } + ")"}\n")
        File("build/reports").mkdirs(); File("build/reports/gamebook-llm.md").writeText(sb.toString())
        llm.close(); db.close()
        assertTrue(texts.size + rounds >= turns - 2, "параграфов от модели ${texts.size}, раундов по правилам $rounds из $turns")
        assertTrue(story.distinct().size >= story.size - 1, "страницы вне боя не повторяются")
        assertTrue(gb.won || gb.dead || turns == maxTurns)
    }

    /** Подготовка квеста заранее настоящей моделью, затем партия по готовым страницам. */
    @Test fun prepareWholeQuestWithRealModel() {
        val path = System.getenv("LIVEBOOK_MODEL")?.takeIf { File(it).exists() && System.getenv("LIVEBOOK_NATIVE_DIR") != null } ?: return println("пропущен")
        val llm = LlamaLlm(path, CTX, 4); llm.configureThreads(4, false)
        // LIVEBOOK_PREP_MODEL — отдельная (большая) модель для подготовки, как в приложении.
        val big = System.getenv("LIVEBOOK_PREP_MODEL")?.takeIf { File(it).exists() }?.let { LlamaLlm(it, CTX, 4).also { m -> m.configureThreads(4, false) } }
        val db = Db(":memory:"); val books = BookRepository(db); val saves = SaveRepository(db)
        val game = GameOrchestrator(books, saves) { llm }
        // Книгу и героя можно задать снаружи: LIVEBOOK_BOOK=<файл>, LIVEBOOK_HERO=<имя>, LIVEBOOK_ROLE=<роль>.
        val bookFile = System.getenv("LIVEBOOK_BOOK")?.let { File(it) }?.takeIf { it.exists() } ?: Fixtures.sampleFile
        val hero = System.getenv("LIVEBOOK_HERO") ?: "Арсений"; val role = System.getenv("LIVEBOOK_ROLE") ?: "странник"
        val bookId = books.addBook(BookImporter.import(bookFile.name, bookFile.readBytes())); books.indexBook(bookId)
        val t0 = System.nanoTime()
        val runs = System.getenv("LIVEBOOK_RUNS")?.toIntOrNull() ?: 24
        val created = game.prepareQuest(bookId, hero, role, "canon", true, GameSettings(seed = 3), runs = runs, prepModel = big)
        val prepMs = (System.nanoTime() - t0) / 1e6
        val pages = books.pageCount(bookId)
        val g = game.newGame(bookId, hero, role, "canon", true, gamebook = true, rng = Random(5))
        val sb = StringBuilder("# Квест, подготовленный заранее: «${books.books().first { it.id == bookId }.title}» (${(big ?: llm).meta("general.name")}, настольная машина)\n\n")
        sb.append("- Герой: $hero, $role\n")
        sb.append("- Подготовка: написано страниц $pages и описаний ${books.loreTextCount(bookId)} за ${(prepMs / 1000).toInt()} с (в среднем ${(prepMs / pages.coerceAtLeast(1)).toInt()} мс на страницу вместе с описаниями)\n")
        var ready = 0; var total = 0; var choice = "start"; var slow = 0.0; var fast = 0.0; val rng = Random(11)
        val log = StringBuilder()
        // LIVEBOOK_AFTER_TURNS — сколько ходов сыграть после подготовки (0 — только подготовка).
        val afterTurns = System.getenv("LIVEBOOK_AFTER_TURNS")?.toIntOrNull() ?: 120
        while (total < afterTurns) {
            val before = saves.state(g)!!.gamebook!!
            val label = before.choices.firstOrNull { it.id == choice }?.label ?: "Начало"
            val t = System.nanoTime(); val r = game.gamebookTurn(g, choice, GameSettings(seed = 3), rng = rng); val ms = (System.nanoTime() - t) / 1e6
            total++; if (r.cached) { ready++; fast += ms } else slow += ms
            log.append("**Страница ${r.page}. $label** ${if (r.cached) "(готовая, ${ms.toInt()} мс)" else "(дописана по ходу, ${ms.toInt()} мс)"}\n\n${r.narrative}\n\n_${r.notes.firstOrNull().orEmpty()}_\n\n")
            val gb = r.state.gamebook!!; if (gb.dead || gb.won) break
            val cs = gb.choices
            choice = (cs.firstOrNull { it.kind == "flee" && r.state.hero.hp <= 6 } ?: cs.firstOrNull { it.kind == "strike" } ?: cs.firstOrNull { it.kind == "eat" } ?: cs.firstOrNull { it.kind == "talk" && it.label.startsWith("Расспросить") } ?: cs.firstOrNull { it.kind == "search" }
                ?: cs.firstOrNull { it.label.startsWith("Открыть ключом") } ?: cs.firstOrNull { it.kind == "go" && !it.label.contains("заперто") && it.target !in gb.visited } ?: cs.first()).id
        }
        val gb = saves.state(g)!!.gamebook!!
        sb.append("- Партия после подготовки: $total ходов, из них $ready открыли готовую страницу (в среднем ${if (ready > 0) (fast / ready).toInt() else 0} мс), ${total - ready} дописаны по ходу (в среднем ${if (total > ready) (slow / (total - ready)).toInt() else 0} мс)\n")
        sb.append("- Исход: ${if (gb.won) "финал, цель достигнута" else if (gb.dead) "герой погиб" else "не закончена"}; всего страниц в квесте теперь ${books.pageCount(bookId)}\n\n## Партия\n\n").append(log)
        sb.append("\n## Первые страницы подготовки\n\n")
        val prepPages = db.query("SELECT num, body FROM quest_page WHERE book_id=? ORDER BY num LIMIT 10", bookId) { it.int(0) to it.str(1) }
        prepPages.forEach { (num, body) -> sb.append("**Страница $num** (${Text.splitSentences(body).size} предложений, ${body.length} знаков)\n\n$body\n\n") }
        sb.append("\n## Описания мест и портреты (пишутся один раз на книгу)\n\n")
        books.loreTexts(bookId).take(6).forEach { (kind, body) -> sb.append("**${if (kind == "place") "Место" else "Персонаж"}.** $body\n\n") }
        File("build/reports").mkdirs(); File("build/reports/quest-prepared.md").writeText(sb.toString())
        llm.close(); big?.close(); db.close()
        assertTrue(pages >= (if (runs < 24) 5 else 30) && created == pages, "страниц $pages")
        if (runs >= 24) assertTrue(ready * 10 >= total * 6, "готовых $ready из $total")
    }
}
