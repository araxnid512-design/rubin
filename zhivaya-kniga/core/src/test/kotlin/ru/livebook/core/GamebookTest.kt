package ru.livebook.core

import ru.livebook.core.game.Checks
import ru.livebook.core.game.GamebookEngine
import ru.livebook.core.game.TurnResult
import ru.livebook.core.model.Combat
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Item
import java.io.File
import ru.livebook.core.importer.BookImporter
import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** Кубики с заранее заданными значениями. */
class Dice(vararg values: Int) : Random() {
    private val q = ArrayDeque(values.toList())
    override fun nextBits(bitCount: Int): Int = 0
    override fun nextInt(from: Int, until: Int): Int = if (q.isEmpty()) 3 else q.removeFirst()
}

class GamebookTest {
    private fun World.start(vararg dice: Int = intArrayOf(4, 3, 4, 3)): String = game.newGame(addSample(), "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(*dice))
    private fun World.put(g: String, f: (GameState) -> GameState) = db.exec("UPDATE game SET state=? WHERE id=?", f(saves.state(g)!!).toJson(), g)
    private fun World.gb(g: String) = saves.state(g)!!.gamebook!!

    @Test fun heroHasNoStatsOnlyCircumstances() = World().use { w ->
        val g = w.start()
        val s = w.saves.state(g)!!
        val gb = s.gamebook!!
        // Ни Ловкости, ни Силы, ни Удачи: герой цел, а исход решают бросок и обстоятельства.
        assertEquals(0, gb.wounds); assertEquals(0, gb.noise); assertEquals(Checks.RULES, gb.dice)
        assertTrue(gb.dice.contains("9 и больше — получилось"))
        // Старые сохранения без книги-игры читаются как раньше.
        assertNull(GameState.fromJson(s.copy(gamebook = null).toJson()).gamebook)
        assertEquals(s, GameState.fromJson(s.toJson()))
        // Старое сохранение посреди боя: противник с Ловкостью и Силой становится просто крепким.
        w.put(g) { it.copy(gamebook = it.gamebook!!.copy(skill = 10, luck = 8, combat = Combat("голем", 9, 10, 2, "Северные ворота"))) }
        val r = w.game.gamebookTurn(g, "hit", rng = Dice(6, 6))
        assertEquals(1, r.state.gamebook!!.combat!!.stamina, r.notes.single()); assertEquals(0, r.state.gamebook!!.combat!!.skill)
    }

    @Test fun firstParagraphAndChoices() = World().use { w ->
        val g = w.start()
        val r = w.game.gamebookTurn(g, "start")
        assertEquals("llm", r.kind)
        val gb = r.state.gamebook!!
        assertEquals(1, gb.para)
        println("ВЫБОР: " + gb.choices.joinToString(" | ") { it.label })
        assertTrue(gb.choices.any { it.kind == "talk" && it.label.contains("Миру") })
        assertTrue(gb.choices.any { it.kind == "search" })
        assertTrue(gb.choices.any { it.kind == "go" && it.label.contains("Старая башня") && it.label.contains("заперто") })
        assertTrue(gb.choices.size in 3..7)
        // Первая страница: сначала описание места и тех, кто рядом, затем сама страница.
        val i = w.llm.prompts.indexOfFirst { it.contains("параграфы книги-игры") }
        val p = w.llm.prompts[i]
        assertTrue(p.contains("говори «вы»") && w.llm.prompts.count { it.contains("параграфы книги-игры") } == 1)
        assertTrue(w.llm.grammars[i]!!.contains("\"Вы \""))
        assertEquals("Страница 1. Начало", w.saves.turns(g).single().action)
        assertEquals("error", w.game.gamebookTurn(g, "нет-такого").kind)
        assertEquals(1, w.gb(g).para, "неверный выбор ничего не меняет")
    }

    @Test fun talkAdvancesThePlot() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val r = w.game.gamebookTurn(g, "talk:mira")
        assertTrue(r.beat.startsWith("в сцене всплывает зацепка"), r.beat)
        assertTrue(w.llm.prompts.last().contains("Упомяни своими словами: ") && w.llm.prompts.last().contains("Выбор читателя: расспросить Миру"))
        assertEquals(1, r.state.findNpc("Мира")!!.relation); assertEquals(1, r.state.usedClues.size)
        assertEquals(1, r.state.stage, "первая глава короткая: одной зацепки хватает, сюжет идёт дальше")
        // На новом этапе у Миры есть новая новость, а после неё — уже нет.
        val second = w.game.gamebookTurn(g, "talk:mira")
        assertTrue(second.beat.isNotEmpty() && second.beat != r.beat)
    }

    @Test fun searchAlwaysFindsThePlotItemDiceDecideTheRest() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val gold = w.saves.state(g)!!.hero.gold
        val ok = w.game.gamebookTurn(g, "search", rng = Dice(6, 5, 4))
        println("ПОИСК: " + ok.notes.single())
        assertTrue(ok.notes.single().contains("Обыск: 6 + 5 = 11 — получилось.") && ok.state.hasItem("ржавый ключ"), ok.notes.toString())
        assertEquals(gold + 4, ok.state.hero.gold); assertEquals(0, ok.state.gamebook!!.wounds)
        assertTrue(w.llm.prompts.last().contains("Важно: Вы находите здесь: ржавый ключ."))
        assertTrue(ok.state.gamebook!!.choices.none { it.kind == "search" }, "одно место обыскивается один раз")
        // 6–8: нашли, но нашумели. Шум потом приводит врагов, а пока его можно переждать.
        World().use { w2 ->
            val g2 = w2.start(); w2.game.gamebookTurn(g2, "start")
            val mid = w2.game.gamebookTurn(g2, "search", rng = Dice(4, 4))
            assertTrue(mid.notes.single().contains("получилось, но есть цена")); assertEquals(1, mid.state.gamebook!!.noise); assertTrue(mid.state.hasItem("ржавый ключ"))
            assertTrue(mid.state.gamebook!!.choices.any { it.kind == "wait" && it.label.startsWith("Переждать") })
            val calm = w2.game.gamebookTurn(g2, "wait")
            assertEquals(0, calm.state.gamebook!!.noise); assertTrue(w2.llm.prompts.last().contains("Шум стихает"))
        }
        // Неудача: ловушка и рана, но ключ всё равно найден — сюжет не заходит в тупик.
        World().use { w2 ->
            val g2 = w2.start(); w2.game.gamebookTurn(g2, "start")
            val bad = w2.game.gamebookTurn(g2, "search", rng = Dice(1, 2))
            assertTrue(bad.notes.single().contains("не вышло")); assertEquals(1, bad.state.gamebook!!.wounds); assertTrue(bad.state.hasItem("ржавый ключ"))
            assertTrue(w2.llm.prompts.last().contains("вы ранены"), "модель знает, что герой ранен")
            // Раненый может перевязать раны — раз на этом месте.
            val rest = bad.state.gamebook!!.choices.single { it.kind == "rest" }
            val healed = w2.game.gamebookTurn(g2, rest.id, rng = Dice(6))
            assertEquals(0, healed.state.gamebook!!.wounds); assertTrue(healed.state.gamebook!!.choices.none { it.kind == "rest" })
        }
    }

    @Test fun lockedPlaceKeyOrOtherWays() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val id = w.gb(g).choices.first { it.target == "Старая башня" }.id
        // Без ключа: можно пробиться силой, искать обход или отступить. Каждый способ — один раз.
        val blocked = w.game.gamebookTurn(g, id)
        assertTrue(blocked.state.location.contains("Лисья свеча")); assertTrue(blocked.notes.single().contains("Заперто"))
        assertEquals("Старая башня", blocked.state.gamebook!!.obstacle)
        println("У ЗАПЕРТОГО: " + blocked.state.gamebook!!.choices.joinToString(" | ") { it.label })
        assertTrue(listOf("force", "climb", "retreat").all { k -> blocked.state.gamebook!!.choices.any { it.kind == k } })
        val forced = w.game.gamebookTurn(g, "force", rng = Dice(1, 2))
        assertEquals(1, forced.state.gamebook!!.wounds); assertEquals(1, forced.state.gamebook!!.noise, "выбивать дверь — громко")
        assertTrue(forced.state.gamebook!!.choices.none { it.kind == "force" }, "второй раз тем же способом нельзя")
        val climbed = w.game.gamebookTurn(g, "climb", rng = Dice(6, 5, 6, 6))
        assertEquals("Старая башня", climbed.state.location); assertTrue(climbed.state.lockedLocations.isEmpty()); assertEquals("", climbed.state.gamebook!!.obstacle)
        // С ключом — как прежде.
        World().use { w2 ->
            val g2 = w2.start(); w2.game.gamebookTurn(g2, "start")
            w2.put(g2) { it.copy(inventory = it.inventory + Item("kluch", "ржавый ключ")).let { s -> s.copy(gamebook = s.gamebook!!.copy(choices = GamebookEngine.choices(s))) } }
            assertTrue(w2.gb(g2).choices.any { it.label.startsWith("Открыть ключом") })
            val opened = w2.game.gamebookTurn(g2, w2.gb(g2).choices.first { it.target == "Старая башня" }.id)
            assertEquals("Старая башня", opened.state.location); assertTrue(opened.state.lockedLocations.isEmpty()); assertTrue(opened.notes.single().contains("ржавый ключ"))
        }
        // Отмычка открывает третий путь.
        World().use { w3 ->
            val g3 = w3.start(); w3.game.gamebookTurn(g3, "start")
            w3.put(g3) { it.copy(inventory = it.inventory + Item("otm", "тонкая проволока")) }
            w3.game.gamebookTurn(g3, w3.gb(g3).choices.first { it.target == "Старая башня" }.id)
            val pick = w3.gb(g3).choices.single { it.kind == "pick" }
            assertTrue(pick.label.contains("тонкая проволока"))
            val r = w3.game.gamebookTurn(g3, pick.id, rng = Dice(4, 4, 6, 6))
            assertEquals("Старая башня", r.state.location); assertFalse(r.state.hasItem("тонкая проволока"), "6–8: открыли, но проволока сломалась")
        }
    }

    @Test fun whatYouCanDoComesFromThePlotAndItems() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        fun threat(c: Combat) = w.put(g) { it.copy(gamebook = it.gamebook!!.copy(combat = c)).let { s -> s.copy(gamebook = s.gamebook!!.copy(choices = GamebookEngine.choices(s))) } }
        threat(Combat("волк", stamina = 2, cameFrom = "Северные ворота"))
        println("ВОЛК, ПУСТЫЕ РУКИ: " + w.gb(g).choices.joinToString(" | ") { it.label })
        assertEquals(listOf("hit", "hide", "flee"), w.gb(g).choices.map { it.id }, "нечем стрелять и нечем пугать — только руки, укрыться или бежать")
        assertTrue(w.gb(g).choices.last().label.contains("быстрый"))
        // Пистолет без патронов не стреляет; с патронами — стреляет. Факел пугает зверя.
        w.put(g) { it.copy(inventory = it.inventory + Item("pist", "старый пистолет")) }; threat(Combat("волк", stamina = 2, cameFrom = "Северные ворота"))
        assertTrue(w.gb(g).choices.none { it.kind == "shoot" })
        w.put(g) { it.copy(inventory = it.inventory + Item("ammo", "патроны", 2) + Item("fak", "смоляной факел")) }; threat(Combat("волк", stamina = 2, cameFrom = "Северные ворота"))
        println("ВОЛК, ПИСТОЛЕТ И ФАКЕЛ: " + w.gb(g).choices.joinToString(" | ") { it.label })
        assertEquals(listOf("shoot:fire", "hit", "fire", "hide", "flee"), w.gb(g).choices.map { it.id })
        val calls = w.llm.prompts.size
        // 6–8: попал, но выстрел слышно далеко. Опасность не позади — страница по правилам, без модели.
        val r1 = w.game.gamebookTurn(g, "shoot:fire", rng = Dice(3, 3))
        println("ВЫСТРЕЛ: " + r1.notes.single() + "\nТЕКСТ: " + r1.narrative)
        assertTrue(r1.notes.single().contains("Выстрел: 3 + 3 + 1 (старый пистолет) = 7 — получилось, но есть цена."), r1.notes.single())
        assertEquals("rules", r1.kind); assertTrue(r1.narrative.contains("грохот разносится далеко"), r1.narrative)
        assertEquals(1, r1.state.gamebook!!.combat!!.stamina); assertEquals(2, r1.state.gamebook!!.noise); assertEquals(1, r1.state.findItem("патроны")!!.qty)
        assertEquals(listOf(true), w.llm.prompts.drop(calls).map { it.contains("впервые видит противника") }, "модель писала только портрет волка")
        val gold = r1.state.hero.gold
        val r2 = w.game.gamebookTurn(g, "shoot:fire", rng = Dice(6, 5))
        // Конец опасности: первая фраза по правилам, дальше пишет модель.
        assertEquals("llm", r2.kind); assertTrue(r2.narrative.startsWith("Выстрел достигает цели: волк больше не поднимется."), r2.narrative)
        assertTrue(w.llm.prompts.last().contains("Вы побеждаете: волк повержен") && w.llm.grammars.last()!!.contains("\"Волк \""))
        assertNull(r2.state.gamebook!!.combat); assertEquals(1, r2.state.gamebook!!.kills); assertEquals(gold, r2.state.hero.gold, "у волка монет нет")
        assertTrue(r2.state.inventory.none { it.name == "патроны" }, "патроны кончились"); assertTrue(r2.state.journal.last().contains("побеждён: волк"))
        // Шум не прошёл даром: при следующем переходе по следу приходят враги.
        val go = r2.state.gamebook!!.choices.first { it.kind == "go" && !it.label.contains("заперто") }
        // Место уже знакомое: там никто не ждёт, значит, если нападут, то именно на шум.
        w.put(g) { it.copy(gamebook = it.gamebook!!.copy(visited = it.gamebook!!.visited + go.target)) }
        val hunted = w.game.gamebookTurn(g, go.id)
        assertNotNull(hunted.state.gamebook!!.combat, hunted.notes.single()); assertTrue(hunted.state.gamebook!!.combat!!.ambush)
        assertTrue(w.llm.prompts.last().contains("Шум не прошёл даром"), w.llm.prompts.last().takeLast(400))
        assertEquals(0, hunted.state.gamebook!!.noise)
        // Опасность названа последней фразой по правилам — даже если модель о ней промолчала.
        assertTrue(hunted.narrative.endsWith("бросается ${hunted.state.gamebook!!.combat!!.enemy}."), hunted.narrative.takeLast(200))
    }

    @Test fun talkingFireHidingFleeingAndDeath() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        fun threat(c: Combat) = w.put(g) { it.copy(gamebook = it.gamebook!!.copy(combat = c)).let { s -> s.copy(gamebook = s.gamebook!!.copy(choices = GamebookEngine.choices(s))) } }
        // С человеком можно договориться — один раз. 10+: уходит и обмолвится кое о чём.
        threat(Combat("разбойник", round = 1, cameFrom = "Северные ворота"))
        assertTrue(w.gb(g).choices.any { it.kind == "parley" }); assertTrue(w.gb(g).choices.none { it.kind == "hide" }, "раз противник уже рядом и не темно — не укрыться")
        val talk = w.game.gamebookTurn(g, "parley", rng = Dice(6, 5))
        assertNull(talk.state.gamebook!!.combat); assertTrue(talk.narrative.startsWith("Слова действуют"), talk.narrative); assertTrue(talk.beat.isNotEmpty())
        // 6–8: уходит, но забирает монеты.
        w.put(g) { it.copy(hero = it.hero.copy(gold = 5)) }; threat(Combat("разбойник", round = 1, cameFrom = "Северные ворота"))
        val paid = w.game.gamebookTurn(g, "parley", rng = Dice(4, 3))
        assertNull(paid.state.gamebook!!.combat); assertEquals(2, paid.state.hero.gold)
        // Огонь пугает зверя: 6–8 — зверь уходит, но факел гаснет.
        w.put(g) { it.copy(inventory = it.inventory + Item("fak", "смоляной факел")) }; threat(Combat("волк", round = 1, cameFrom = "Северные ворота"))
        val fire = w.game.gamebookTurn(g, "fire", rng = Dice(4, 3))
        assertNull(fire.state.gamebook!!.combat); assertFalse(fire.state.hasItem("смоляной факел")); assertEquals(0, fire.state.gamebook!!.kills, "напуганный — не побеждённый")
        // Фонарь не гаснет, но цена всё равно есть: в суматохе он разбивается.
        w.put(g) { it.copy(inventory = it.inventory + Item("fon", "масляный фонарь")) }; threat(Combat("волк", round = 1, cameFrom = "Северные ворота"))
        val lamp = w.game.gamebookTurn(g, "fire", rng = Dice(4, 3))
        assertNull(lamp.state.gamebook!!.combat); assertFalse(lamp.state.hasItem("масляный фонарь")); assertTrue(lamp.narrative.contains("разбивается"), lamp.narrative)
        // Бегство: голем не быстрый. Не вышло — рана, опасность не позади; вышло — вы там, откуда пришли.
        threat(Combat("голем", stamina = 2, round = 1, cameFrom = "Северные ворота"))
        val caught = w.game.gamebookTurn(g, "flee", rng = Dice(1, 2))
        assertEquals(1, caught.state.gamebook!!.wounds); assertNotNull(caught.state.gamebook!!.combat); assertEquals("rules", caught.kind)
        val fled = w.game.gamebookTurn(g, "flee", rng = Dice(6, 6))
        assertNull(fled.state.gamebook!!.combat); assertEquals("Северные ворота", fled.state.location)
        // Гибель: третья рана. Выбора больше нет, это записано в сохранении.
        w.put(g) { it.copy(gamebook = it.gamebook!!.copy(wounds = 2)) }; threat(Combat("голем", stamina = 2, round = 1, cameFrom = "Северные ворота"))
        val dead = w.game.gamebookTurn(g, "hit", rng = Dice(1, 1))
        assertTrue(dead.notes.single().contains("1 + 1 − 1 (тяжёлая рана) − 1 (голые руки)"), dead.notes.single())
        assertTrue(dead.state.gamebook!!.dead); assertTrue(dead.state.gamebook!!.choices.isEmpty())
        assertTrue(w.llm.prompts.last().contains("Вы погибаете")); assertTrue(dead.narrative.contains("Голем наносит последний удар"), dead.narrative)
        assertEquals("error", w.game.gamebookTurn(g, "hit").kind)
        assertNotNull(w.saves.undoLastTurn(g), "последний ход можно переиграть")
        assertFalse(w.gb(g).dead)
    }

    @Test fun mapOpensChapterByChapter() = World().use { w ->
        val g = w.start()
        val sites = w.books.entities(w.saves.state(g)!!.bookId, "site")
        println("МЕСТА ИЗ КНИГИ: " + sites.joinToString { "${it.name} (гл. ${it.firstChapter + 1})" })
        assertTrue(sites.any { it.name == "Северные ворота" } && sites.any { it.name.contains("астерская") }, sites.map { it.name }.toString())
        assertTrue(sites.none { it.name.startsWith("Сво") || it.name.startsWith("Дыхани") }, "местоимения и существительные — не названия")
        val start = w.saves.state(g)!!.knownLocations
        assertTrue(start.none { it == "Мастерская" } && start.any { it.contains("Лисья свеча") } && start.any { it == "Северные ворота" }, "в начале известны места первой главы: $start")
        w.game.gamebookTurn(g, "start"); w.game.gamebookTurn(g, "talk:mira")
        val mid = w.saves.state(g)!!
        assertTrue(mid.stage == 1 && mid.knownLocations.any { it == "Разрушенная крепость" } && mid.knownLocations.none { it == "Мастерская" }, "открылась вторая глава: ${mid.stage} ${mid.knownLocations}")
    }

    @Test fun firstVisitMayStartAFight() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        assertTrue(GamebookEngine.threats(w.books, w.saves.state(g)!!.bookId, 2).any { it == "глиняный голем" }, "враги берутся из книги")
        var fights = 0
        for (c in w.gb(g).choices.filter { it.kind == "go" && !it.label.contains("заперто") }) {
            w.put(g) { s -> s.copy(location = "Трактир «Лисья свеча»", gamebook = s.gamebook!!.copy(combat = null)).let { x -> x.copy(gamebook = x.gamebook!!.copy(choices = GamebookEngine.choices(x))) } }
            val id = w.gb(g).choices.firstOrNull { it.target == c.target }?.id ?: continue
            val r = w.game.gamebookTurn(g, id)
            if (r.state.gamebook!!.combat != null) { fights++; assertTrue(r.notes.single().contains("Опасность:")); assertTrue(r.narrative.endsWith(r.state.gamebook!!.combat!!.enemy + "."), r.narrative.takeLast(150)); assertTrue(r.state.gamebook!!.choices.map { it.id }.containsAll(listOf("hit", "flee"))) }
            // Повторный приход боя не начинает.
        }
        println("БОЁВ ПРИ ПЕРВОМ ПОСЕЩЕНИИ: $fights")
    }

    @Test fun storyReachesTheFinale() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        var turns = 0
        val path = ArrayList<String>()
        // Разумный игрок (см. Bot); все броски удачные — проверяем, что история доходит до финала.
        while (!w.gb(g).won && !w.gb(g).dead && turns < 70) {
            val c = Bot.pick(w.saves.state(g)!!)
            path += c.label.take(28)
            w.game.gamebookTurn(g, c.id, rng = Dice(5, 5, 6, 6, 5, 5)); turns++
        }
        println("ПУТЬ: " + path.joinToString(" → "))
        val s = w.saves.state(g)!!
        println("ФИНАЛ через $turns ходов, глава ${s.stage + 1}, зацепок ${s.usedClues.size}, мест ${s.gamebook!!.visited.size}, побед ${s.gamebook!!.kills}, раны ${s.gamebook!!.wounds}")
        assertTrue(s.gamebook!!.won, "финал достигнут")
        assertTrue(s.quests.all { it.status == "done" }); assertTrue(s.gamebook!!.choices.isEmpty())
        assertTrue(w.llm.prompts.last().contains("Это финал"))
        assertEquals(turns + 1, s.gamebook!!.para)
        assertTrue(s.gamebook!!.visited.size >= 3 && s.lockedLocations.isEmpty(), "до финала надо пройти мир и открыть башню")
        assertTrue(s.knownLocations.any { it == "Мастерская" }, "к финалу открыты места последней главы")
    }

    @Test fun modelFailureKeepsTheDiceResult() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        w.replies.addAll(listOf("…", "Я."))
        val r = w.game.gamebookTurn(g, "search", rng = Dice(1, 1))
        assertEquals("fallback", r.kind); assertTrue(r.notice.contains("ход засчитан"))
        assertTrue(r.state.hasItem("ржавый ключ"), "исход кубиков не теряется")
        assertTrue(r.narrative.contains("ржавый ключ")); assertEquals(2, w.gb(g).para)
        w.llm.cancelNext = true
        assertEquals("error", w.game.gamebookTurn(g, "talk:mira").kind); assertEquals(2, w.gb(g).para)
    }
}

class QuestPagesTest {
    @Test fun samePlaceSameChoiceSamePage() = World().use { w ->
        val book = w.addSample()
        val g1 = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        val a1 = w.game.gamebookTurn(g1, "start"); val b1 = w.game.gamebookTurn(g1, "talk:mira")
        assertFalse(a1.cached); assertEquals(1, a1.page); assertEquals(2, b1.page)
        val calls = w.llm.prompts.size
        // Новая партия по той же книге: те же страницы открываются мгновенно, модель не вызывается.
        val g2 = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(6, 6, 6, 6))
        val a2 = w.game.gamebookTurn(g2, "start"); val b2 = w.game.gamebookTurn(g2, "talk:mira")
        assertTrue(a2.cached && b2.cached); assertEquals(calls, w.llm.prompts.size)
        assertEquals(a1.narrative, a2.narrative); assertEquals(b1.narrative, b2.narrative); assertEquals(listOf(1, 2), listOf(a2.page, b2.page))
        assertEquals("Страница 2. Расспросить Миру", w.saves.turns(g2).last().action)
        // Готовые страницы читаются и без модели; ненаписанная страница без модели — понятная ошибка.
        w.llmAvailable = false
        val g3 = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        assertTrue(w.game.gamebookTurn(g3, "start").cached)
        val miss = w.game.gamebookTurn(g3, "search")
        assertEquals("error", miss.kind); assertTrue(miss.notice.contains("ещё не написана"))
        assertEquals(1, w.saves.state(g3)!!.gamebook!!.para, "ход без страницы не засчитан")
        // Другой герой — другие страницы; очистка стирает всё.
        assertEquals(2, w.books.pageCount(book)); w.books.clearPages(book); assertEquals(0, w.books.pageCount(book))
    }

    @Test fun repeatedEventGetsItsOwnPage() = World().use { w ->
        val book = w.addSample()
        fun play(dice: Random): List<TurnResult> {
            val g = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
            w.game.gamebookTurn(g, "start", rng = dice)
            // Мира рассказывает новость на каждом этапе; после этого «просто поговорить» — одно и то же событие дважды подряд.
            repeat(3) { w.game.gamebookTurn(g, "talk:mira", rng = dice) }
            return listOf(w.game.gamebookTurn(g, "talk:mira", rng = dice), w.game.gamebookTurn(g, "talk:mira", rng = dice))
        }
        val (e1, e2) = play(Dice())
        // Второй раз — не тот же текст слово в слово, а своя страница.
        assertFalse(e2.cached, "второй раз модель пишет новый вариант"); assertTrue(e1.page != e2.page, "${e1.page} ${e2.page}")
        // Новая партия по тому же пути открывает те же два варианта готовыми.
        val calls = w.llm.prompts.size
        val (f1, f2) = play(Dice())
        assertTrue(f1.cached && f2.cached); assertEquals(calls, w.llm.prompts.size)
        assertEquals(listOf(e1.page, e2.page), listOf(f1.page, f2.page))
    }

    @Test fun questCanBePreparedInAdvance() = World().use { w ->
        val book = w.addSample()
        var seen = 0
        val created = w.game.prepareQuest(book, "Арсений", "странник", "canon", true) { pages, _ -> seen = pages }
        val pages = w.books.pageCount(book)
        println("ПОДГОТОВКА: написано страниц $pages, вызовов модели ${w.llm.prompts.size}")
        assertTrue(pages >= 25, "страниц: $pages"); assertEquals(pages, seen); assertEquals(pages, created)
        assertTrue(w.saves.games().isEmpty(), "пробные прохождения не остаются в списке игр")
        // Повторная подготовка почти ничего не добавляет.
        val again = w.game.prepareQuest(book, "Арсений", "странник", "canon", true, runs = 3)
        println("ПОВТОРНАЯ ПОДГОТОВКА: новых страниц $again")
        assertTrue(again <= pages / 4, "повторно создано $again")
        // Обычная партия после подготовки: большинство страниц уже готово.
        val g = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        var ready = 0; var total = 0; var choice = "start"
        while (total < 25) {
            // Готовой считается и страница по правилам (опасность ещё не позади): модель для неё не нужна.
            val r = w.game.gamebookTurn(g, choice, rng = Random(total)); total++; if (r.cached || r.kind == "rules") ready++
            val gb = r.state.gamebook!!; if (gb.dead || gb.won) break
            val cs = gb.choices
            choice = Bot.pick(r.state).id
        }
        println("ПАРТИЯ ПОСЛЕ ПОДГОТОВКИ: готовых страниц $ready из $total")
        assertTrue(ready * 10 >= total * 7, "готовых $ready из $total")
        // Отмена сохраняет уже написанное.
        w.books.clearPages(book)
        var n = 0
        w.game.prepareQuest(book, "Арсений", "странник", "canon", true, isCancelled = { n >= 5 }) { p, _ -> n = p }
        assertTrue(w.books.pageCount(book) in 5..7)
    }
}

class CastleBookTest {
    @Test fun secondSampleBookBecomesAQuest() = World().use { w ->
        val file = listOf(File("../sample/zamok_voronya_skala.txt"), File("sample/zamok_voronya_skala.txt")).first { it.exists() }
        val book = w.books.addBook(BookImporter.import(file.name, file.readBytes())); w.books.indexBook(book)
        for (k in listOf("person", "place", "site", "lock", "item", "faction")) println("ЗАМОК $k: " + w.books.entities(book, k).joinToString { it.name })
        val pages = w.game.prepareQuest(book, "Радим", "следопыт", "canon", true)
        println("ЗАМОК: страниц $pages")
        var wins = 0; var shown = false
        for (seed in 1..8) {
            val g = w.game.newGame(book, "Радим", "следопыт", "canon", true, gamebook = true, rng = Random(seed))
            var total = 0; var ready = 0; var choice = "start"; val path = ArrayList<String>(); val rng = Random(seed * 31)
            while (total < 120) {
                val before = w.saves.state(g)!!
                path += before.gamebook!!.choices.firstOrNull { it.id == choice }?.label ?: "Начало"
                assertTrue(before.characters.none { it.name == "Радим" }, "герой не должен быть среди собеседников")
                val r = w.game.gamebookTurn(g, choice, rng = rng); total++; if (r.cached) ready++
                val gb = r.state.gamebook!!; if (gb.dead || gb.won) break
                choice = Bot.pick(r.state).id
            }
            val gb = w.saves.state(g)!!.gamebook!!
            println("ЗАМОК партия $seed: ходов $total, готовых страниц $ready, победа ${gb.won}, гибель ${gb.dead}")
            assertTrue(gb.won || gb.dead, "партия $seed не закончилась за $total ходов")
            if (gb.won) { wins++; if (!shown) { shown = true; println("ЗАМОК ПУТЬ: " + path.joinToString(" → ")) } }
        }
        assertTrue(wins >= 2, "побед $wins из 8")
        assertTrue(pages >= 30, "страниц $pages")
    }
}
