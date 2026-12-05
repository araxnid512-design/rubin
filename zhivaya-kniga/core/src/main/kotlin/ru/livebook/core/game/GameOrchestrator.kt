package ru.livebook.core.game

import ru.livebook.core.llm.GameSettings
import ru.livebook.core.llm.GenParams
import ru.livebook.core.llm.GenStats
import ru.livebook.core.llm.GrammarBuilder
import ru.livebook.core.model.Quest
import ru.livebook.core.llm.LocalLlm
import ru.livebook.core.llm.PromptBuilder
import ru.livebook.core.llm.ResponseParser
import ru.livebook.core.lore.BookRepository
import ru.livebook.core.lore.EntityExtractor
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Gamebook
import ru.livebook.core.model.Hero
import ru.livebook.core.model.Item
import ru.livebook.core.model.Morph
import ru.livebook.core.model.Npc
import ru.livebook.core.model.Text
import ru.livebook.core.model.TurnBrief
import ru.livebook.core.rules.GameEvent
import ru.livebook.core.rules.Rejected
import ru.livebook.core.rules.RulesEngine

sealed class Intent {
    object Inventory : Intent(); object Status : Intent(); object Save : Intent(); object Journal : Intent()
    object Quests : Intent(); object Characters : Intent(); object Help : Intent(); object Where : Intent()
    data class Creative(val text: String) : Intent()
}

/** Простые команды распознаются без модели и выполняются мгновенно; всё остальное — творческое действие. */
object IntentParser {
    private val MAP = listOf(
        Intent.Inventory to listOf("инвентарь", "вещи", "мои вещи", "что у меня есть", "что у меня", "рюкзак", "сумка", "что в сумке", "показать инвентарь", "проверить инвентарь", "открыть инвентарь", "проверяю инвентарь"),
        Intent.Status to listOf("статус", "состояние", "здоровье", "герой", "мой статус", "как я", "показать статус", "сколько у меня монет", "сколько монет", "монеты", "деньги"),
        Intent.Save to listOf("сохранить", "сохранить игру", "сохранение", "сохранись", "сохраниться", "сохрани", "сохрани игру"),
        Intent.Journal to listOf("журнал", "дневник", "что было", "история", "показать журнал"),
        Intent.Quests to listOf("задания", "квесты", "задание", "мои задания", "цели"),
        Intent.Characters to listOf("персонажи", "кто рядом", "кто здесь", "знакомые", "отношения"),
        Intent.Where to listOf("где я", "место", "где я нахожусь", "локация"),
        Intent.Help to listOf("помощь", "справка", "команды", "что делать", "help", "?"),
    )

    fun parse(input: String): Intent {
        val t = Text.norm(input).trim().trim('.', '!', '?', ' ').replace(Regex("\\s+"), " ")
        for ((intent, phrases) in MAP) if (t in phrases) return intent
        return Intent.Creative(input.trim())
    }
}

data class TurnResult(
    /** llm — ответ локальной модели; system — мгновенная команда; fallback — модель дала сбой; error — ход не выполнен. */
    val kind: String,
    val narrative: String,
    val state: GameState,
    val applied: List<GameEvent> = emptyList(),
    val rejected: List<Rejected> = emptyList(),
    val notes: List<String> = emptyList(),
    val suggestions: List<String> = emptyList(),
    val stats: GenStats? = null,
    val turn: Int = 0,
    val notice: String = "",
    /** Поворот сюжета, который «режиссёр» подбросил в эту сцену (для журнала проверок). */
    val beat: String = "",
    /** Книга-игра: номер страницы квеста и взята ли она готовой (без вызова модели). */
    val page: Int = 0,
    val cached: Boolean = false,
    /** Почему из страницы вырезались предложения (вещь не из мира книги, имя героя, повтор описания) — для журнала проверок. */
    val filtered: List<String> = emptyList(),
)

interface TurnListener {
    /** Нейтральный статус ожидания («Рассказчик думает…») — это не текст модели. */
    fun onStatus(status: String) {}
    /** Видимый текст сцены по мере генерации (без служебных строк). */
    fun onText(visible: String) {}
    /** Готовое предложение — его можно отдавать в озвучку. */
    fun onSentence(sentence: String) {}
}

class GameOrchestrator(private val books: BookRepository, private val saves: SaveRepository, private val llm: () -> LocalLlm?) {

    /** Создание приключения: стартовое место, персонажи и вещи берутся из уже проиндексированной части книги. */
    fun newGame(bookId: String, heroName: String, heroRole: String, storyMode: String, bookHero: Boolean, gamebook: Boolean = false, rng: kotlin.random.Random = kotlin.random.Random.Default, length: Int = 1): String {
        val book = books.book(bookId) ?: throw IllegalArgumentException("книга не найдена")
        val persons = books.entities(bookId, "person")
        val places = books.entities(bookId, "place")
        val name = heroName.trim().ifEmpty { "Странник" }
        // Стартовое место: самое раннее в книге; конкретное заведение («…» в названии) предпочтительнее целого края.
        val startEntity = places.sortedWith(compareBy({ it.firstChapter }, { if ('«' in it.name) 0 else 1 }, { -it.freq })).firstOrNull()
        val start = startEntity?.name ?: "Начало пути"
        val nearStems = books.search(bookId, start, 6).filter { it.chapterIdx == (startEntity?.firstChapter ?: 0) }.flatMap { Text.stems(it.text) }.toSet()
        val heroStem = Text.stemKey(name)
        val npcs = persons.filter { !(bookHero && (it.stem == heroStem || Text.norm(it.name) == Text.norm(name))) }.take(40).map { p ->
            Npc(Text.slug(p.name), p.name, lastSeen = if (p.firstChapter == (startEntity?.firstChapter ?: 0) && Text.stems(p.name).any { it in nearStems }) start else "", note = p.descr)
        }.distinctBy { it.id }
        var gold = 3
        var items = emptyList<Item>()
        if (bookHero) {
            val kit = startKit(bookId, name)
            gold = kit.first; items = kit.second
        }
        // Запертые места книги и главная цель героя — основа сюжета.
        val locks = books.entities(bookId, "lock")
        val goal = (if (bookHero) StoryDirector.mainQuest(books, bookId, name) else null) ?: StoryDirector.mysteryQuest(books, bookId, start)
        var state = GameState(
            bookId = bookId, storyMode = if (storyMode == "alternate") "alternate" else "canon",
            hero = Hero(name, heroRole.trim().take(60), gold = gold), location = start,
            inventory = items, characters = npcs, knownLocations = (listOf(start) + places.map { it.name } + locks.map { it.name }).distinct().take(40),
            lockedLocations = locks.map { it.name }.filter { Text.stemKey(it) != Text.stemKey(start) },
            canonFacts = (books.entities(bookId, "rule").map { it.descr } + locks.map { it.descr }).distinct().take(8),
            quests = listOfNotNull(goal?.let { Quest("main", it.replaceFirstChar { c -> c.uppercase() }) }),
        )
        state = state.copy(suggestions = Suggestions.build(state))
        // Книга-игра: характеристик нет, исход решают бросок и обстоятельства.
        if (gamebook) {
            // Карта открывается по главам: в начале известны только места первой главы.
            val first = books.entities(bookId).filter { it.kind in GamebookEngine.PLACE_KINDS && it.firstChapter <= (startEntity?.firstChapter ?: 0) }.map { it.name }
            state = GamebookEngine.rollHero(state.copy(knownLocations = (listOf(start) + first).distinctBy { Text.stemKey(it) }.take(40)), rng, length)
        }
        return saves.createGame(bookId, "$name — ${book.title}", state)
    }

    /** Стартовые вещи героя книги: ищем рядом с его именем числа монет и предметы из словаря (детерминированно). */
    private fun startKit(bookId: String, hero: String): Pair<Int, List<Item>> {
        var gold = 0
        val items = LinkedHashMap<String, Item>()
        val heroStems = Text.stems(hero).toSet()
        for (hit in books.search(bookId, "$hero принёс имел с собой монеты", 6)) {
            for (s in Text.splitSentences(hit.text)) {
                if (!RulesEngine.hasAny(s, listOf("принёс", "принес", "с собой", "имел", "было при", "в кармане", "за поясом", "носил", "хранил", "взял из дома", "достал"))) continue
                val around = Text.stems(hit.text).toSet()
                if (heroStems.none { it in around }) continue
                if (gold == 0) RulesEngine.namedCoins(s)?.let { gold = it }
                val words = s.split(Regex("[^А-Яа-яЁё-]+")).filter { it.isNotEmpty() }
                for ((i, w) in words.withIndex()) {
                    val st = Text.stem(w)
                    if (st !in EntityExtractor.ITEM_NOUNS || st.startsWith("монет")) continue
                    val adj = words.getOrNull(i - 1)?.takeIf { it[0].isLowerCase() && Regex("(ый|ий|ой|ая|яя|ое|ее|ые|ие|ую|юю)$").containsMatchIn(it) }
                    val nm = (if (adj != null) "$adj $w" else w).lowercase()
                    val tail = words.getOrNull(i + 1)?.takeIf { Text.stem(it) in EntityExtractor.ITEM_NOUNS && Text.stem(w).startsWith("обрыв") }
                    val full = if (tail != null) "$nm ${tail.lowercase()}" else nm
                    if (items.size < 5) items.putIfAbsent(Text.stemKey(full), Item(Text.slug(full), full))
                }
            }
        }
        return (if (gold == 0) 3 else gold) to items.values.filter { cand -> items.values.none { it !== cand && it.name.length > cand.name.length && Text.stems(it.name).containsAll(Text.stems(cand.name)) } }
    }

    fun turn(gameId: String, input: String, settings: GameSettings = GameSettings(), listener: TurnListener = object : TurnListener {}): TurnResult {
        val state = saves.state(gameId) ?: throw IllegalArgumentException("игра не найдена")
        val action = input.trim()
        if (action.isEmpty()) return TurnResult("error", "", state, notice = "Напиши, что делает герой.")
        return when (val intent = IntentParser.parse(action)) {
            is Intent.Creative -> creativeTurn(gameId, state, intent.text, settings, listener)
            else -> systemTurn(gameId, state, intent)
        }
    }

    /** Вступительная сцена — тоже настоящая генерация модели. */
    fun opening(gameId: String, settings: GameSettings = GameSettings(), listener: TurnListener = object : TurnListener {}): TurnResult {
        val state = saves.state(gameId) ?: throw IllegalArgumentException("игра не найдена")
        return creativeTurn(gameId, state, "осматриваюсь вокруг и прислушиваюсь", settings, listener)
    }

    private fun systemTurn(gameId: String, s: GameState, intent: Intent): TurnResult {
        val text = when (intent) {
            Intent.Inventory -> if (s.inventory.isEmpty()) "У тебя нет вещей. Монет: ${s.hero.gold}." else "У тебя: " + s.inventory.joinToString(", ") { if (it.qty > 1) "${it.name} (${it.qty})" else it.name } + ". Монет: ${s.hero.gold}."
            Intent.Status -> "${s.hero.name}${if (s.hero.role.isBlank()) "" else ", " + s.hero.role}. Здоровье ${s.hero.hp} из ${s.hero.maxHp}, монет ${s.hero.gold}. Место: ${s.location}. Ход ${s.timeTick}."
            Intent.Save -> { saves.saveSlot(gameId, 1, "Быстрое сохранение"); "Игра сохранена в слот 1." }
            Intent.Journal -> if (s.journal.isEmpty()) "Журнал пока пуст." else s.journal.takeLast(8).joinToString("\n")
            Intent.Quests -> s.quests.filter { it.status == "active" }.let { q -> if (q.isEmpty()) "Активных заданий нет." else "Задания: " + q.joinToString("; ") { it.title } + "." }
            Intent.Characters -> s.nearbyNpcs().let { n -> if (n.isEmpty()) "Рядом никого знакомого." else "Рядом: " + n.joinToString(", ") { "${it.name} (${relationWord(it.relation)})" } + "." }
            Intent.Where -> "Ты здесь: ${s.location}."
            else -> "Пиши любое действие своими словами — например: «спрошу хозяйку о брате». Быстрые команды: инвентарь, статус, журнал, задания, кто рядом, сохранить."
        }
        return TurnResult("system", text, s, suggestions = s.suggestions)
    }

    /**
     * Перемещение — явное намерение игрока, поэтому его решает движок, а не модель:
     * место определяется по тексту действия, запертые пути проверяются правилами.
     */
    private fun resolveMove(state: GameState, action: String): Pair<GameState, List<String>> {
        if (!RulesEngine.hasAny(action, RulesEngine.MOVE)) return state to emptyList()
        val known = state.knownLocations.filter { Text.stemKey(it) != Text.stemKey(state.location) }
            .filter { loc -> Text.stems(loc).lastOrNull { it.length >= 3 }?.let { it in Text.stems(action) } == true }
            .maxByOrNull { loc -> Text.stems(loc).count { it in Text.stems(action) } }
        val target = known ?: Morph.destination(action) ?: return state to emptyList()
        if (Text.stemKey(target) == Text.stemKey(state.location)) return state to emptyList()
        val r = RulesEngine.apply(state.copy(timeTick = state.timeTick - 1), listOf(GameEvent(GameEvent.MOVE, target)), action, target)
        return if (r.applied.isEmpty()) state to r.rejected.map { "Путь в «$target» закрыт: ${it.reason}." } + r.notes else populate(r.state) to r.notes
    }

    private fun creativeTurn(gameId: String, state0: GameState, action: String, settings0: GameSettings, listener: TurnListener): TurnResult {
        val model = model() ?: return TurnResult("error", "", state0, notice = "Локальная модель не установлена. Открой «Настройки» → «Установить модель из файла».")
        val settings = settings0.copy(small = model.isSmall)
        val (state, moveNotes) = resolveMove(state0, action)
        val moved = state.location != state0.location
        val book = books.book(state.bookId)
        listener.onStatus("Рассказчик обдумывает сцену…")
        val near = state.nearbyNpcs().map { it.name }
        // Лор сцены зависит только от места и тех, кто рядом, — он не меняется от хода к ходу и остаётся в KV-кеше.
        val sceneLore = books.search(state.bookId, "${state.location} ${near.joinToString(" ")}", if (settings.economy) 1 else 2).map { it.text }
        val actionLore = if (settings.economy) emptyList() else books.search(state.bookId, action, 2).map { it.text }
        val lexicon = EntityExtractor.ITEM_NOUNS
        val constraints = RulesEngine.constraints(state, action, lexicon) + moveNotes.filter { it.startsWith("Путь") } + (if (moved) listOf("Герой только что пришёл сюда: ${state.location}.") else emptyList())
        val grammar = GrammarBuilder.build(near, settings)
        // «Режиссёр сюжета»: зацепка из книги или осложнение для этой сцены.
        val beat = StoryDirector.beat(state, books, action)

        // Промпт должен поместиться в контекст: при нехватке сначала урезаем лор, потом историю.
        var history = settings.historyTurns
        var loreChars = settings.loreChars
        var prompt = PromptBuilder.build(state, book?.title.orEmpty(), sceneLore, actionLore, constraints, beat.text, action, settings, history, loreChars)
        val budget = model.contextSize - settings.maxTokens - 16
        while (model.countTokens(prompt) > budget && (history > 0 || loreChars > 0)) {
            if (loreChars > 150) loreChars /= 2 else if (history > 0) history-- else loreChars = 0
            prompt = PromptBuilder.build(state, book?.title.orEmpty(), sceneLore, actionLore, constraints, beat.text, action, settings, history, loreChars)
        }

        val recentReplies = state.history.takeLast(3).map { it.reply }
        val avoid = (recentReplies + (if (settings.small) listOf(PromptBuilder.EXAMPLES) else emptyList())).joinToString(" ").ifEmpty { null }
        var parsed = ResponseParser.parse("", action)
        var stats: GenStats? = null
        var raw = ""
        var cancelled = false
        for (attempt in 0..1) {
            val sb = StringBuilder()
            var shown = ""
            var spoken = 0
            if (attempt == 1) { listener.onStatus("Ответ получился негодным — рассказчик пробует ещё раз…"); listener.onText("") }
            val res = try {
                model.generate(prompt, GenParams(settings.maxTokens, if (attempt == 0) settings.temp else settings.temp + 0.2f, seed = if (settings.seed < 0) -1 else settings.seed + state.timeTick * 7 + attempt, grammar = grammar, avoid = avoid, repeatPenalty = if (settings.small) 1.18f else 1.1f)) { piece ->
                    sb.append(piece)
                    val vis = ResponseParser.visible(sb.toString())
                    if (attempt == 0 && vis != shown) {
                        shown = vis
                        listener.onText(vis)
                        val done = Text.splitSentences(vis).let { ss -> if (vis.isNotEmpty() && vis.last() in ".!?…»" || sb.contains("\nИТОГ")) ss else ss.dropLast(1) }
                        while (spoken < done.size) listener.onSentence(done[spoken++])
                    }
                    true
                }
            } catch (e: Exception) {
                return TurnResult("error", "", state0, notice = "Сбой локальной модели: ${e.message}. Сохранение не затронуто.")
            }
            stats = res.stats
            raw = res.text
            if (res.stats.stopReason == 2) { cancelled = true; break }
            parsed = ResponseParser.parse(raw, action)
            // Самоповтор: сцена почти дословно совпала с прошлой или с примером из промпта — первая попытка бракуется.
            if (parsed.valid && attempt == 0) {
                val first = Text.splitSentences(parsed.narrative).firstOrNull().orEmpty()
                val same = (recentReplies + PromptBuilder.EXAMPLES).any { old -> ResponseParser.overlap(parsed.narrative, old) > 0.7 || Text.splitSentences(old).any { ResponseParser.overlap(first, it) > 0.6 } }
                if (same) parsed = parsed.copy(valid = false, problem = "повтор прошлой сцены")
            }
            if (parsed.valid) {
                if (attempt == 1) { listener.onText(parsed.narrative); Text.splitSentences(parsed.narrative).forEach { listener.onSentence(it) } }
                else { val all = Text.splitSentences(parsed.narrative); while (spoken < all.size) listener.onSentence(all[spoken++]) }
                break
            }
        }
        if (cancelled) return TurnResult("error", "", state0, stats = stats, notice = "Генерация остановлена. Ход не засчитан, сохранение не изменилось.")

        if (!parsed.valid) {
            // Честный запасной вариант: мир не меняется, игроку прямо сказано о сбое.
            val text = "Мгновение ничего не происходит — мир будто замер."
            val next = state0.copy(timeTick = state0.timeTick + 1)
            val n = saves.commitTurn(gameId, state0, next, TurnRecord(0, action, text, kind = "fallback"))
            listener.onText(text)
            return TurnResult("fallback", text, next, stats = stats, turn = n, suggestions = state0.suggestions,
                notice = "Локальная модель дважды дала негодный ответ (${parsed.problem}). Показана запасная фраза, состояние мира не менялось. Попробуй переформулировать действие.")
        }

        // Изменения мира выводятся из слов игрока и текста сцены, затем проверяются движком.
        val loreText = (sceneLore + actionLore).joinToString(" ")
        val proposed = RulesEngine.infer(state, action, parsed.narrative, loreText, lexicon, state.history.takeLast(2).joinToString(" ") { it.reply }, books.entities(state.bookId, "item").map { it.name })
        val result = RulesEngine.apply(beat.state, proposed, action, parsed.narrative, loreText)
        var next = result.state
        next = next.copy(history = (next.history + TurnBrief(action, parsed.narrative)).takeLast(6))
        next = next.copy(suggestions = Suggestions.build(next))
        val statsText = stats?.let { "ttft=${it.ttftMs.toInt()}мс; ${"%.1f".format(it.tokensPerSecond)} ток/с; всего ${it.totalMs.toInt()}мс; промпт ${it.promptTokens} (из кеша ${it.reusedTokens}); ответ ${it.genTokens}" }.orEmpty()
        val applied = (if (moved) listOf(GameEvent(GameEvent.MOVE, state.location)) else emptyList()) + result.applied
        val n = saves.commitTurn(gameId, state0, next, TurnRecord(0, action, parsed.narrative, applied, "llm", statsText))
        return TurnResult("llm", parsed.narrative, next, applied, result.rejected, moveNotes + result.notes, next.suggestions, stats, n, beat = beat.text)
    }

    /**
     * Ход книги-игры. Сначала правила и кубики решают, чем кончился выбор (это не зависит от модели),
     * затем модель пишет параграф об уже случившемся. [choiceId] = "start" — первый параграф.
     */
    // ---------- книга-игра ----------

    /** Модель, которой сейчас пишет подготовка квеста (например, большая 4B); в обычной игре — основная. */
    @Volatile private var override: LocalLlm? = null
    private fun model(): LocalLlm? = override ?: llm()

    /**
     * Фоновая запись страниц наперёд. «Эпоха» меняется, когда игрок что-то выбрал или занял модель другим делом:
     * фон тогда останавливается. Если игрок выбрал как раз ту страницу, которую фон дописывает, фон её допишет, а текст пойдёт на экран.
     */
    val epoch = java.util.concurrent.atomic.AtomicInteger()
    @Volatile var chosen: String? = null
    @Volatile var writing: String? = null
    @Volatile var watcher: TurnListener? = null

    /** Игрок выбрал вариант: фон останавливается, если пишет не эту страницу. Возвращает true, если фон пишет как раз её. */
    fun interruptBackground(choiceId: String?, listener: TurnListener? = null): Boolean {
        chosen = choiceId; watcher = listener
        epoch.incrementAndGet()
        val same = choiceId != null && writing == choiceId
        // Отменяем только модель, занятую фоном: обращение к model() могло бы загрузить модель прямо в потоке интерфейса.
        if (!same) bgModel?.cancel()
        return same
    }
    @Volatile private var bgModel: LocalLlm? = null

    /**
     * Кубики каждого выбора заранее определены: они зависят от партии, номера страницы и самого выбора.
     * Поэтому фон пишет именно ту страницу, которая выпадет, а отмена хода не даёт перебросить кубики.
     */
    fun diceRng(gameId: String, state: GameState, choiceId: String): kotlin.random.Random =
        kotlin.random.Random(gameId.hashCode().toLong() * 1_000_003L + (state.gamebook?.para ?: 0) * 7919L + choiceId.hashCode())

    private data class PagePlan(val out: GamebookEngine.Outcome, val state: GameState, val settings: GameSettings, val key: String, val near: List<String>, val enemy: String, val base: String = key)

    private fun plan(state0: GameState, out: GamebookEngine.Outcome, settings0: GameSettings): PagePlan {
        // Обычная страница — развёрнутая; страница после стычки короче. Страница пишется один раз, поэтому на длине не экономим.
        val fight = out.fight
        val settings = settings0.copy(small = model()?.isSmall ?: false, gamebook = true, rich = !settings0.economy && !fight, fight = fight && !settings0.economy)
        val state = populate(out.state)
        val near = state.nearbyNpcs().map { it.name }
        val enemy = state.gamebook?.combat?.enemy ?: state0.gamebook?.combat?.enemy.orEmpty()
        // Страницы квеста постоянны: тот же поворот событий в этой книге всегда ведёт на ту же страницу, без вызова модели.
        // Если в этой партии такая страница уже была, берётся следующий её вариант: второй раз — вариант 2, и так далее.
        val base = pageKey(state, out, state0.gamebook?.combat?.round ?: 0, if (settings0.economy) "short" else if (settings0.detail) "long" else "")
        val repeat = state0.gamebook?.pages?.count { it == base } ?: 0
        return PagePlan(out, state, settings, if (repeat == 0) base else "$base-$repeat", near, enemy, base)
    }

    private data class Written(val body: String, val num: Int, val cached: Boolean, val failed: Boolean, val problem: String = "",
                               val stats: GenStats? = null, val stopped: Boolean = false, val error: String = "", val filtered: List<String> = emptyList(), val rules: Boolean = false)

    /** Текст страницы: готовый из базы или написанный моделью и сохранённый. [prefix] — уже показанные описания над страницей. */
    private fun writePage(state0: GameState, p: PagePlan, listener: TurnListener, stop: () -> Boolean = { false }, prefix: String = ""): Written {
        // Пока опасность не позади, страница описана правилами — модель не нужна (и страница не сохраняется: её текст зависит от кубиков).
        if (p.out.rules.isNotEmpty()) return Written(p.out.rules, 0, cached = true, failed = false, rules = true)
        books.page(p.state.bookId, p.key)?.let { (num, body) -> return Written(body, num, cached = true, failed = false) }
        val model = model() ?: return Written("", 0, false, true, error = "nomodel")
        val state = p.state; val settings = p.settings; val out = p.out
        val title = books.book(state.bookId)?.title.orEmpty()
        val sceneLore = books.search(state.bookId, "${state.location} ${p.near.joinToString(" ")}", if (settings.economy) 1 else if (settings.prep) 3 else 2).map { it.text }
        // Читатель уже видел описание места — страница его не повторяет, а держится тех же подробностей.
        val placeFull = if (settings.rich) books.loreText(state.bookId, "place", Text.stemKey(state.location)).orEmpty() else ""
        val placeNote = Text.splitSentences(placeFull).take(2).joinToString(" ")
        val grammar = GrammarBuilder.build(p.near, settings, p.enemy)
        var history = settings.historyTurns; var loreChars = settings.loreChars
        // В бою — облик противника из его портрета, чтобы удары описывались про того же самого зверя или человека.
        val foeFull = if (settings.fight && p.enemy.isNotEmpty()) books.loreText(state.bookId, "person", Text.stemKey(p.enemy)).orEmpty() else ""
        val foeNote = Text.splitSentences(foeFull).take(2).joinToString(" ")
        fun mk() = PromptBuilder.build(state, title, sceneLore, emptyList(), out.important, out.beat, out.action, settings, history, loreChars, placeNote, foeNote)
        var prompt = mk()
        val budget = model.contextSize - settings.maxTokens - 16
        while (model.countTokens(prompt) > budget && (history > 0 || loreChars > 0)) {
            if (loreChars > 150) loreChars /= 2 else if (history > 0) history-- else loreChars = 0
            prompt = mk()
        }
        val recent = state0.history.takeLast(3).map { it.reply }
        val avoid = (recent + (if (settings.small) listOf(PromptBuilder.GAMEBOOK_EXAMPLES) else emptyList()) + listOf(placeNote)).joinToString(" ").trim().ifEmpty { null }
        // Модель любит переписывать описание места и начало прошлых страниц слово в слово. Такие предложения на развёрнутой странице
        // не показываются, не озвучиваются и не сохраняются.
        val seenSents = if (settings.rich || settings.fight) (Text.splitSentences(placeFull) + Text.splitSentences(foeFull) + recent.flatMap { Text.splitSentences(it) }).filter { it.length > 20 } else emptyList()
        val minKept = if (settings.rich || settings.fight) 2 else 1
        // Страница не выходит за рамки книги. Кроме повторов не показываются предложения: с вещами не из мира книги; с именем героя
        // (страница говорит читателю «вы»); с персонажем, которого нет рядом; с оружием, которого у героя нет; с именем, которого нет в книге.
        val characters = state.characters.map { it.name }
        val others = characters + listOfNotNull(p.enemy.ifEmpty { null })
        val facts = (listOf(out.action, out.beat) + out.important).joinToString(" ")
        val allowedNames = p.near + listOfNotNull(p.enemy.ifEmpty { null }, state.hero.name)
        val known = others + state.hero.name + state.hero.role + state.knownLocations + state.location + state.inventory.map { it.name } + title + facts
        val items = state.inventory.map { it.name }
        val problems = HashMap<String, String?>()
        fun problem(st: String): String? = problems.getOrPut(st) { WorldCheck.problem(books, state.bookId, st, state.hero.name, others, characters, allowedNames, facts, items, known) }
        fun dup(st: String) = seenSents.any { ResponseParser.overlap(st, it) > 0.6 } || problem(st) != null
        fun shownText(vis: String): String {
            val ss = Text.splitSentences(vis); val complete = vis.isNotEmpty() && vis.last() in ".!?…»"
            return ((if (complete) ss else ss.dropLast(1)).filterNot { dup(it) } + (if (complete) emptyList() else listOfNotNull(ss.lastOrNull()))).joinToString(" ")
        }
        var parsed = ResponseParser.parse("", out.action)
        var stats: GenStats? = null
        val rejected = ArrayList<String>()
        for (attempt in 0..1) {
            val sb = StringBuilder(); var shown = ""; var spoken = 0
            if (attempt == 1) listener.onText(prefix)
            val res = try {
                model.generate(prompt, GenParams(settings.maxTokens, if (attempt == 0) settings.temp else settings.temp + 0.2f, seed = if (settings.seed < 0) -1 else settings.seed + state.timeTick * 7 + attempt, grammar = grammar, avoid = avoid, repeatPenalty = (if (settings.small) 1.18f else 1.1f) + attempt * 0.15f)) { piece ->
                    if (stop()) return@generate false
                    sb.append(piece)
                    val vis = ResponseParser.visible(sb.toString())
                    if (attempt == 0 && vis != shown) {
                        shown = vis; listener.onText(prefix + shownText(vis))
                        val done = Text.splitSentences(vis).let { ss -> if (vis.isNotEmpty() && vis.last() in ".!?…»") ss else ss.dropLast(1) }
                        while (spoken < done.size) { val st = done[spoken++]; if (!dup(st)) listener.onSentence(st) }
                    }
                    true
                }
            } catch (e: Exception) { return Written("", 0, false, true, error = e.message ?: "сбой") }
            stats = res.stats
            if (res.stats.stopReason == 2 || (res.stats.stopReason == 3 && stop())) return Written("", 0, false, true, stats = stats, stopped = true)
            parsed = ResponseParser.parse(res.text, "")
            if (parsed.valid) {
                val all = Text.splitSentences(parsed.narrative); val kept = all.filterNot { dup(it) }
                // Если вырезано почти всё, страницу пишем заново.
                // По одной записи на каждое вырезанное предложение — с причиной.
                val why = all.filter { dup(it) }.map { problem(it) ?: "повтор описания места" }
                if (why.isNotEmpty()) { rejected += why; parsed = if (kept.size >= minKept) parsed.copy(narrative = kept.joinToString(" ")) else parsed.copy(valid = false, problem = why.first()) }
            }
            if (parsed.valid && attempt == 0) {
                val first = Text.splitSentences(parsed.narrative).firstOrNull().orEmpty()
                if (SERVICE.any { parsed.narrative.contains(it) }) parsed = parsed.copy(valid = false, problem = "служебное слово в тексте")
                else if ((recent + PromptBuilder.GAMEBOOK_EXAMPLES).any { old -> ResponseParser.overlap(parsed.narrative, old) > 0.7 || Text.splitSentences(old).any { ResponseParser.overlap(first, it) > 0.6 } }) parsed = parsed.copy(valid = false, problem = "повтор прошлой сцены")
            }
            // Вторая попытка: служебные слова вырезаются вместе с предложением.
            if (attempt == 1 && parsed.valid && SERVICE.any { parsed.narrative.contains(it) }) {
                val clean = Text.splitSentences(parsed.narrative).filter { st -> SERVICE.none { st.contains(it) } }.joinToString(" ")
                parsed = if (clean.length >= 12) parsed.copy(narrative = clean) else parsed.copy(valid = false, problem = "служебное слово в тексте")
            }
            if (parsed.valid) {
                if (attempt == 1) { listener.onText(prefix + parsed.narrative); Text.splitSentences(parsed.narrative).forEach { listener.onSentence(it) } }
                else {
                    listener.onText(prefix + parsed.narrative)
                    val all = Text.splitSentences(res.text.let { ResponseParser.visible(it) }); while (spoken < all.size) { val st = all[spoken++]; if (!dup(st)) listener.onSentence(st) }
                }
                break
            }
        }
        if (!parsed.valid) return Written("", 0, false, true, parsed.problem, stats, filtered = rejected)
        return Written(parsed.narrative, books.putPage(state.bookId, p.key, parsed.narrative), false, false, stats = stats, filtered = rejected)
    }

    /**
     * Описание места или портрет персонажа: берётся из базы или пишется моделью один раз на книгу.
     * Показывается при первой встрече, поэтому сама страница может рассказывать о событии, а не об обстановке.
     */
    fun describe(state: GameState, kind: String, name: String, listener: TurnListener = object : TurnListener {}, stop: () -> Boolean = { false }, prefix: String = ""): String? {
        val key = Text.stemKey(name)
        books.loreText(state.bookId, kind, key)?.let { return it }
        val model = model() ?: return null
        val small = model.isSmall
        val title = books.book(state.bookId)?.title.orEmpty()
        val lore = if (kind == "place") books.search(state.bookId, name, 3).joinToString(" ") { it.text }
            else (books.entities(state.bookId, "person").firstOrNull { it.name == name }?.descr.orEmpty() + " " + books.search(state.bookId, name, 2).joinToString(" ") { it.text })
        val clipped = clipText(lore, if (small) 600 else 1400)
        val foe = kind == "person" && name == state.gamebook?.combat?.enemy
        val prompt = if (kind == "place") PromptBuilder.placeDescription(title, name, clipped, small) else PromptBuilder.portrait(title, name, clipped, state.location, small, foe)
        // Портрет начинается с имени (у противников оно со строчной буквы: «глиняный голем»).
        val starts = if (kind == "place") listOf("Перед вами ", "Вы ", "Здесь ", "Вокруг ", "В ", "На ", "Над ", "Тишин") else listOf(name.replaceFirstChar { it.uppercase() } + " ")
        val (mn, mx) = if (kind == "place") (if (small) 4 to 5 else 6 to 8) else 3 to 4
        val grammar = GrammarBuilder.description(starts, mn, mx)
        listener.onStatus(if (kind == "place") "Рассказчик описывает место…" else if (foe) "Рассказчик описывает противника…" else "Рассказчик описывает персонажа…")
        for (attempt in 0..1) {
            val sb = StringBuilder()
            val res = try {
                model.generate(prompt, GenParams(maxTokens = if (kind == "place") 460 else 240, temp = 0.6f + attempt * 0.2f, seed = 17 + attempt, grammar = grammar,
                    avoid = if (small) PromptBuilder.PLACE_EXAMPLE else null, repeatPenalty = if (small) 1.18f else 1.1f)) { piece ->
                    if (stop()) return@generate false
                    sb.append(piece); listener.onText(prefix + ResponseParser.visible(sb.toString())); true
                }
            } catch (e: Exception) { return null }
            if (res.stats.stopReason == 2 || (res.stats.stopReason == 3 && stop())) return null
            val parsed = ResponseParser.parse(res.text, "")
            if (!parsed.valid || SERVICE.any { parsed.narrative.contains(it) }) continue
            // Почти дословный пересказ книги или образца — это не описание.
            if (ResponseParser.overlap(parsed.narrative, clipped) > 0.85 || ResponseParser.overlap(parsed.narrative, PromptBuilder.PLACE_EXAMPLE) > 0.6) continue
            // Вещи не из мира книги, имя героя и имена, которых нет в книге: первая попытка пишется заново, во второй такие предложения вырезаются.
            var body = parsed.narrative
            val names = state.characters.map { it.name } + name
            val clean = WorldCheck.clean(books, state.bookId, body, state.hero.name, names,
                known = names + state.hero.name + state.hero.role + state.knownLocations + state.location + (books.book(state.bookId)?.title.orEmpty()))
            if (clean.length < body.length) { if (attempt == 0) continue; body = clean; if (Text.splitSentences(body).size < 2) return null }
            listener.onText(prefix + body)
            Text.splitSentences(body).forEach { listener.onSentence(it) }
            books.putLoreText(state.bookId, kind, key, body)
            return body
        }
        return null
    }

    /** Описания при первой встрече: место (если вы здесь впервые) и персонажи рядом. Возвращает тексты и отметки «уже видели». */
    private fun intros(state0: GameState, p: PagePlan, listener: TurnListener, stop: () -> Boolean): Pair<List<String>, List<String>> {
        val gb0 = state0.gamebook ?: return emptyList<String>() to emptyList()
        if (p.settings.economy || p.state.gamebook?.dead == true) return emptyList<String>() to emptyList()
        val want = ArrayList<Pair<String, String>>()
        if ("place:" + Text.stemKey(p.state.location) !in gb0.seen) want += "place" to p.state.location
        // В бою на сцене противник: его портрет вместо портретов остальных.
        val enemy = p.state.gamebook?.combat?.enemy
        if (enemy != null) { if ("person:" + Text.stemKey(enemy) !in gb0.seen) want += "person" to enemy }
        else p.state.nearbyNpcs().take(2).forEach { if ("person:" + Text.stemKey(it.name) !in gb0.seen) want += "person" to it.name }
        val texts = ArrayList<String>(); val marks = ArrayList<String>()
        for ((kind, name) in want) {
            if (stop()) break
            val prefix = if (texts.isEmpty()) "" else texts.joinToString("\n\n") + "\n\n"
            // Готовое описание тоже показывается и озвучивается; новое — по мере того, как модель его пишет.
            val ready = books.loreText(p.state.bookId, kind, Text.stemKey(name))
            val t = ready ?: describe(p.state, kind, name, listener, stop, prefix) ?: continue
            if (ready != null) { listener.onText(prefix + t); Text.splitSentences(t).forEach { listener.onSentence(it) } }
            texts += t; marks += "$kind:" + Text.stemKey(name)
        }
        return texts to marks
    }

    fun gamebookTurn(gameId: String, choiceId: String, settings0: GameSettings = GameSettings(), listener: TurnListener = object : TurnListener {}, rng: kotlin.random.Random? = null): TurnResult {
        val state0 = saves.state(gameId) ?: throw IllegalArgumentException("игра не найдена")
        state0.gamebook ?: return TurnResult("error", "", state0, notice = "Это приключение не в режиме книги-игры.")
        val label = if (choiceId == "start") "Начало" else GamebookEngine.choices(state0).firstOrNull { it.id == choiceId }?.label ?: return TurnResult("error", "", state0, notice = "Такого выбора сейчас нет.")
        listener.onStatus("Кубики брошены. Рассказчик пишет параграф…")
        val out = GamebookEngine.apply(state0, choiceId, rng ?: diceRng(gameId, state0, choiceId), books) { st, source -> StoryDirector.clue(st, books, source) }
        val p = plan(state0, out, settings0)
        val note = GameEvent("note", out.note)
        // Сначала — описание места и персонажей, если читатель видит их впервые (пишутся один раз на книгу).
        val (intro, marks) = intros(state0, p, listener) { false }
        val introText = if (intro.isEmpty()) "" else intro.joinToString("\n\n") + "\n\n"
        // Исход боя назван первой фразой по правилам; модель продолжает после неё (её текст хранится отдельно, как страница).
        if (out.lead.isNotEmpty()) { listener.onText(introText + out.lead); Text.splitSentences(out.lead).forEach { listener.onSentence(it) } }
        val prefix = introText + if (out.lead.isEmpty()) "" else out.lead + " "
        val w = writePage(state0, p, listener, prefix = prefix)
        if (w.cached) { listener.onText(prefix + w.body); Text.splitSentences(w.body).forEach { listener.onSentence(it) } }
        if (w.error == "nomodel") return TurnResult("error", "", state0, notice = "Эта страница квеста ещё не написана, а модель не установлена. Установи модель в настройках или подготовь квест заранее.")
        if (w.error.isNotEmpty()) return TurnResult("error", "", state0, notice = "Сбой локальной модели: ${w.error}. Ход не засчитан.")
        if (w.stopped) return TurnResult("error", "", state0, stats = w.stats, notice = "Генерация остановлена. Ход не засчитан.")
        // Механика уже сработала, поэтому при сбое модели параграф заменяется сухой записью исхода — и об этом сказано прямо.
        val body = if (w.failed) (out.important.joinToString(" ").ifEmpty { "Вы действуете, как решили." }).also { listener.onText(prefix + it) } else w.body
        // Появилась опасность — последняя фраза по правилам, если модель о ней промолчала.
        val tail = if (out.tail.isEmpty() || Checks.named(body, p.enemy)) "" else " " + out.tail
        if (tail.isNotEmpty()) { listener.onText(prefix + body + tail); listener.onSentence(out.tail) }
        val gb = p.state.gamebook!!
        val next = p.state.copy(history = (p.state.history + TurnBrief(out.action, body)).takeLast(6), gamebook = gb.copy(seen = (gb.seen + marks).distinct().takeLast(200), pages = if (w.rules) gb.pages else (gb.pages + p.base).takeLast(400)))
        val narrative = prefix + body + tail
        val statsText = w.stats?.let { "ttft=${it.ttftMs.toInt()}мс; ${"%.1f".format(it.tokensPerSecond)} ток/с; всего ${it.totalMs.toInt()}мс" }.orEmpty()
        val n = saves.commitTurn(gameId, state0, next, TurnRecord(0, if (w.num > 0) "Страница ${w.num}. $label" else label, narrative, listOf(note), if (w.failed) "fallback" else if (w.rules) "rules" else if (w.cached) "page" else "llm", statsText))
        return TurnResult(if (w.failed) "fallback" else if (w.rules) "rules" else "llm", narrative, next, listOf(note), notes = listOf(out.note), stats = w.stats, turn = n, beat = out.beat, page = w.num, cached = w.cached && !w.rules, filtered = w.filtered,
            notice = if (w.failed) "Модель дважды дала негодный текст (${w.problem}), поэтому параграф заменён краткой записью исхода. Сам ход засчитан." else "")
    }

    /**
     * Пока игрок читает страницу: модель пишет страницы за кнопками выбора (кубики каждого выбора уже известны),
     * а заодно описания мест и персонажей, которые там встретятся. Останавливается, как только игрок что-то выбрал.
     * Возвращает число написанных страниц.
     */
    fun writeAhead(gameId: String, settings0: GameSettings, myEpoch: Int): Int {
        val state0 = saves.state(gameId) ?: return 0
        val gb0 = state0.gamebook ?: return 0
        if (settings0.economy || gb0.dead || gb0.won) return 0
        val m = model() ?: return 0
        val outer = bgModel; bgModel = m
        try { return writeAheadImpl(gameId, state0, gb0, settings0, myEpoch) } finally { bgModel = outer }
    }

    private fun writeAheadImpl(gameId: String, state0: GameState, gb0: Gamebook, settings0: GameSettings, myEpoch: Int): Int {
        var written = 0
        // Сначала то, что выбирают чаще: выстрел и удар перед опасностью, новые места, расспросы.
        val order = gb0.choices.sortedBy { when (it.kind) { "shoot", "hit" -> 0; "go" -> 1; "talk" -> 2; "search" -> 3; else -> 4 } }
        for (c in order) {
            if (epoch.get() != myEpoch) break
            writing = c.id
            // Свою страницу фон дописывает и после выбора игрока; чужие бросает сразу.
            val stop = { epoch.get() != myEpoch && chosen != c.id }
            val relay = object : TurnListener { override fun onText(visible: String) { if (chosen == c.id) watcher?.onText(visible) } }
            try {
                val out = GamebookEngine.apply(state0, c.id, diceRng(gameId, state0, c.id), books) { st, source -> StoryDirector.clue(st, books, source) }
                val p = plan(state0, out, settings0)
                val (intro, _) = intros(state0, p, relay, stop)
                if (stop()) break
                val prefix = if (intro.isEmpty()) "" else intro.joinToString("\n\n") + "\n\n"
                val w = writePage(state0, p, relay, stop, prefix)
                if (!w.cached && !w.failed) written++
            } catch (e: Exception) { break } finally { writing = null }
        }
        return written
    }

    /** Ключ страницы: всё, от чего зависит её текст (место, выбор, исход, зацепка), — но не броски кубиков и не лист героя. */
    private fun pageKey(state: GameState, out: GamebookEngine.Outcome, round: Int, length: String): String {
        // Страницы после стычки общие для всех мест: они зависят только от противника и исхода.
        val fight = round >= 0 && out.fight
        val raw = listOf(state.storyMode, state.hero.name, if (fight) "" else state.location, if (fight) "" else state.nearbyNpcs().joinToString(",") { it.name }, out.action, out.important.joinToString("/"), out.beat, length).joinToString("|")
        return java.security.MessageDigest.getInstance("MD5").digest(raw.toByteArray()).joinToString("") { "%02x".format(it) }
    }

    /**
     * Подготовка квеста заранее: несколько пробных прохождений подряд, в каждом выбирается то, что ещё не пробовали.
     * Все встреченные страницы пишутся моделью и сохраняются; потом игра идёт мгновенно — выбор просто открывает готовую страницу.
     * Страницы подготовки длиннее обычных (7–10 предложений), а в запрос идёт больше текста книги.
     * [prepModel] — отдельная модель для подготовки (например, большая 4B); если её нет, пишет основная.
     * Можно остановить и продолжить: написанные страницы не теряются. Возвращает число новых страниц.
     */
    fun prepareQuest(bookId: String, heroName: String, heroRole: String, storyMode: String, bookHero: Boolean, settings: GameSettings = GameSettings(), runs: Int = 24,
                     isCancelled: () -> Boolean = { false }, prepModel: LocalLlm? = null, onProgress: (pages: Int, run: Int) -> Unit = { _, _ -> }): Int {
        val tried = HashMap<String, Int>()
        var created = 0; var quiet = 0
        val prep = settings.copy(prep = true)
        override = prepModel
        try {
            for (run in 0 until runs) {
                if (isCancelled()) break
                val rng = kotlin.random.Random(1000 + run * 77)
                val g = newGame(bookId, heroName, heroRole, storyMode, bookHero, gamebook = true, rng = rng, length = settings.length)
                var choice = "start"; var steps = 0; var fresh = 0
                try {
                    while (steps < 90 && !isCancelled()) {
                        val r = gamebookTurn(g, choice, prep, rng = rng); steps++
                        if (r.kind == "error") break
                        if (!r.cached && r.kind == "llm") { created++; fresh++ }
                        onProgress(books.pageCount(bookId), run + 1)
                        val gb = r.state.gamebook ?: break
                        if (gb.dead || gb.won || gb.choices.isEmpty()) break
                        val where = "${r.state.location}|${gb.combat?.enemy}|${r.state.stage}|${r.state.inventory.size}"
                        val pick = gb.choices.withIndex().minByOrNull { (i, c) -> (tried["$where|${c.id}"] ?: 0) * 10 + (i + run) % gb.choices.size }!!.value
                        tried.merge("$where|${pick.id}", 1, Int::plus)
                        choice = pick.id
                    }
                } finally { saves.deleteGame(g) }
                quiet = if (fresh <= 1) quiet + 1 else 0
                if (run >= 4 && quiet >= 4) break   // четыре прохождения подряд почти без новых страниц — квест готов
            }
        } finally { override = null }
        return created
    }

    /**
     * Работа между ходами, пока игрок читает сцену: раз в шесть ходов — сводка сюжета; в книге-игре — страницы за кнопками;
     * затем прогрев KV-кеша началом следующего промпта. Вызывать в потоке модели после показа ответа.
     */
    fun betweenTurns(gameId: String, settings0: GameSettings = GameSettings(), myEpoch: Int = epoch.get()): Boolean {
        val model = model() ?: return false
        bgModel = model
        try { return betweenImpl(model, gameId, settings0, myEpoch) } finally { bgModel = null }
    }

    private fun betweenImpl(model: LocalLlm, gameId: String, settings0: GameSettings, myEpoch: Int): Boolean {
        var state = saves.state(gameId) ?: return false
        val settings = settings0.copy(small = model.isSmall, gamebook = state.gamebook != null)
        var summarized = false
        if (state.timeTick >= 6 && state.timeTick - state.summaryTick >= 6 && state.history.size >= 3) {
            state = state.copy(summary = (state.summary + summarize(model, state)).takeLast(3), summaryTick = state.timeTick)
            saves.updateState(gameId, state)
            summarized = true
        }
        if (state.gamebook != null && settings0.ahead && epoch.get() == myEpoch) writeAhead(gameId, settings0, myEpoch)
        if (epoch.get() != myEpoch) return summarized
        val near = state.nearbyNpcs().map { it.name }
        val sceneLore = books.search(state.bookId, "${state.location} ${near.joinToString(" ")}", if (settings.economy) 1 else 2).map { it.text }
        model.warm(PromptBuilder.prefix(state, books.book(state.bookId)?.title.orEmpty(), sceneLore, settings))
        return summarized
    }

    private fun clipText(text: String, max: Int): String {
        val sb = StringBuilder()
        for (s in Text.splitSentences(text.replace(Regex("\\s+"), " "))) { if (sb.length + s.length + 1 > max) break; sb.append(s).append(' ') }
        return sb.toString().trim()
    }

    /** Сводка: факты из журнала (надёжно) плюс одно предложение модели, если оно опирается на события. */
    private fun summarize(model: LocalLlm, state: GameState): String {
        val facts = state.storyFacts.takeLast(4).joinToString("; ") { it.replaceFirstChar { c -> c.lowercase() } }
        val events = state.history.takeLast(6).joinToString(" ") { "Герой: ${PromptBuilder.cleanAction(it.action).take(60)}. Итог: ${PromptBuilder.brief(it.reply)}" }
        val prompt = "<|im_start|>system\nСожми события в одно короткое предложение о том, что сделал герой и к чему это привело. Пиши по-русски, в прошедшем времени, без выдумок. /no_think<|im_end|>\n" +
            "<|im_start|>user\nГерой: спрашиваю кузнеца о дороге. Итог: Гордей кивает в сторону холмов. Герой: покупаю нож. Итог: Гордей протягивает нож.<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\nГерой узнал у кузнеца дорогу и купил нож.<|im_end|>\n" +
            "<|im_start|>user\n$events<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
        val grammar = "root ::= \"Герой \" ch+ \".\"\nch ::= [а-яё0-9 ,;«»—-] | [А-ЯЁ] [а-яё]\n"
        val text = runCatching { model.generate(prompt, GenParams(maxTokens = 48, temp = 0.3f, seed = 5, grammar = grammar)).text.trim() }.getOrDefault("")
        val known = Text.stems(events).toSet()
        val words = Text.stems(text).filter { it.length >= 4 }
        val grounded = text.endsWith(".") && words.size >= 3 && words.count { it in known } * 10 >= words.size * 6
        return listOf(if (grounded) text else "", if (facts.isNotEmpty()) "Изменилось: $facts." else "").filter { it.isNotEmpty() }.joinToString(" ").ifEmpty { "Герой провёл время в месте «${state.location}»." }
    }

    private fun populate(s: GameState): GameState {
        val stems = books.search(s.bookId, s.location, 4).flatMap { Text.stems(it.text) }.toSet()
        // В книге-игре персонаж выходит на сцену не раньше своей главы.
        // И ждёт героя в месте из своей главы (в том, что названо рядом с ним, иначе в первом месте главы).
        val later = if (s.gamebook == null) emptySet() else {
            val all = books.entities(s.bookId)
            val here = Text.stemKey(s.location)
            all.filter { it.kind == "person" }.filter { p ->
                if (p.firstChapter > s.stage) return@filter true
                val spots = all.filter { it.kind in GamebookEngine.PLACE_KINDS && it.firstChapter == p.firstChapter }.map { it.name }.distinctBy { Text.stemKey(it) }
                if (spots.isEmpty()) return@filter false
                val home = spots.firstOrNull { Text.stems(it).all { st -> st in Text.stems(p.descr) } } ?: spots.first()
                Text.stemKey(home) != here
            }.map { it.name }.toSet()
        }
        return s.copy(characters = s.characters.map { if (it.alive && it.canon && it.lastSeen.isEmpty() && it.name !in later && Text.stems(it.name).any { st -> st in stems }) it.copy(lastSeen = s.location) else it })
    }

    companion object {
        private val SERVICE = listOf("Поворот", "Зацепк", "Важно", "Выбор читателя", "Ваш выбор", "ваш выбор", "выбор привёл", "параграф")
        fun relationWord(r: Int): String = when { r >= 6 -> "близкий друг"; r >= 3 -> "друг"; r >= 1 -> "расположен"; r <= -6 -> "враг"; r <= -3 -> "враждебен"; r <= -1 -> "насторожен"; else -> "нейтрален" }
    }
}
