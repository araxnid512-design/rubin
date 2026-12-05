package ru.livebook.core

import ru.livebook.core.game.GamebookEngine
import ru.livebook.core.model.Combat
import ru.livebook.core.game.StoryDirector
import ru.livebook.core.llm.GameSettings
import ru.livebook.core.llm.GrammarBuilder
import ru.livebook.core.model.Text
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** Версия 1.3: страницы наперёд, описания мест и портреты, длинные страницы подготовки, отдельная модель для подготовки. */
class AheadTest {
    private fun World.start(): String = game.newGame(addSample(), "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
    private val pagePrompts: (FakeLlm) -> List<String> = { l -> l.prompts.filter { it.contains("параграфы книги-игры") } }

    @Test fun diceOfEachChoiceAreKnownInAdvance() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val s = w.saves.state(g)!!
        val a = GamebookEngine.apply(s, "search", w.game.diceRng(g, s, "search"), w.books) { st, src -> StoryDirector.clue(st, w.books, src) }
        val b = GamebookEngine.apply(s, "search", w.game.diceRng(g, s, "search"), w.books) { st, src -> StoryDirector.clue(st, w.books, src) }
        assertEquals(a.note, b.note, "тот же выбор на той же странице — те же кубики")
        // Ход без явных кубиков даёт ровно тот исход, который фон уже знал.
        val r = w.game.gamebookTurn(g, "search")
        assertEquals(a.note, r.notes.single())
    }

    @Test fun placeAndPersonAreDescribedOnce() = World().use { w ->
        val g = w.start()
        val r = w.game.gamebookTurn(g, "start")
        val place = w.books.loreText(r.state.bookId, "place", Text.stemKey(r.state.location))
        assertNotNull(place, "описание стартового места записано")
        assertTrue(r.narrative.startsWith(place), "страница начинается с описания места")
        val gb = r.state.gamebook!!
        assertTrue("place:" + Text.stemKey(r.state.location) in gb.seen)
        val placePrompts = w.llm.prompts.count { it.contains("впервые попадает в место") }
        val personPrompts = w.llm.prompts.count { it.contains("впервые видит персонажа") }
        println("ОПИСАНИЯ: место — $placePrompts, персонажи — $personPrompts; рядом: ${r.state.nearbyNpcs().joinToString { it.name }}")
        assertEquals(1, placePrompts)
        assertEquals(r.state.nearbyNpcs().take(2).size, personPrompts)
        // На странице события место не описывается заново, но его подробности идут в запрос.
        assertTrue(pagePrompts(w.llm).single().contains("Как выглядит это место"))
        // Следующий ход на том же месте — без новых описаний.
        val before = w.llm.prompts.size
        val t = w.game.gamebookTurn(g, "search")
        assertEquals(before + 1, w.llm.prompts.size, "только сама страница")
        assertFalse(t.narrative.contains(place))
        // Новая партия по той же книге: описания берутся готовыми, но показываются снова — этот читатель их ещё не видел.
        val g2 = w.game.newGame(r.state.bookId, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        val calls = w.llm.prompts.size
        val r2 = w.game.gamebookTurn(g2, "start")
        assertEquals(calls, w.llm.prompts.size, "всё готово: модель не вызывается")
        assertTrue(r2.narrative.startsWith(place))
        // Стирание страниц стирает и описания.
        w.books.clearPages(r.state.bookId); assertEquals(0, w.books.loreTextCount(r.state.bookId))
    }

    @Test fun pageDoesNotRepeatThePlaceDescription() {
        val place = "Перед вами низкий трактир с закопчёнными балками и длинной стойкой. Над очагом висит медный котёл, пахнет дымом и мокрой шерстью. В углу скрипит лестница наверх."
        val portrait = "Мира стоит за стойкой и протирает кружки полотенцем, поглядывая на дверь."
        // Так модель и ошиблась в настоящем прогоне: страница начиналась с двух предложений описания слово в слово.
        val page = "Перед вами низкий трактир с закопчёнными балками и длинной стойкой. Над очагом висит медный котёл, пахнет дымом и мокрой шерстью. " +
            "Вы садитесь на скамью у окна и разворачиваете обрывок карты. Хозяйка молча ставит перед вами кружку горячего сбитня."
        World(replies = arrayListOf(place, portrait, page)).use { w ->
            val g = w.start()
            val r = w.game.gamebookTurn(g, "start")
            println("СТРАНИЦА БЕЗ ПОВТОРА: ${r.narrative.replace("\n\n", " ¶ ")}")
            assertEquals(1, Regex("закопчёнными").findAll(r.narrative).count(), "описание места на странице один раз")
            assertEquals("Вы садитесь на скамью у окна и разворачиваете обрывок карты. Хозяйка молча ставит перед вами кружку горячего сбитня.", r.narrative.split("\n\n").last())
            assertEquals(r.narrative.split("\n\n").last(), w.saves.state(g)!!.history.last().reply, "в историю и в базу идёт страница без повтора")
        }
    }

    @Test fun enemyGetsAPortraitOnce() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val s = w.saves.state(g)!!
        val f = s.copy(gamebook = s.gamebook!!.copy(combat = Combat("волк", stamina = 2, cameFrom = s.location))).let { x -> x.copy(gamebook = x.gamebook!!.copy(choices = GamebookEngine.choices(x))) }
        w.db.exec("UPDATE game SET state=? WHERE id=?", f.toJson(), g)
        val r = w.game.gamebookTurn(g, "hit", rng = Dice(6, 5))
        val foe = w.llm.prompts.filter { it.contains("впервые видит противника") }
        assertEquals(1, foe.size, "портрет противника при первой встрече"); assertTrue(foe.single().contains("Персонаж: волк"))
        val portrait = w.books.loreText(s.bookId, "person", ru.livebook.core.model.Text.stemKey("волк"))
        assertNotNull(portrait); assertTrue(r.narrative.startsWith(portrait))
        assertTrue(w.llm.grammars.any { it != null && it.contains("\"Волк \"") }, "портрет начинается с имени с большой буквы")
        // Сам удар описан правилами — после портрета: опасность ещё не позади.
        assertEquals("rules", r.kind); assertTrue(r.narrative.length > portrait!!.length + 20)
        // Следующий удар — победа: страницу пишет модель, она знает, как выглядит противник; портрета второй раз нет.
        w.game.gamebookTurn(g, "hit", rng = Dice(6, 5))
        val roundPrompt = pagePrompts(w.llm).last()
        assertTrue(roundPrompt.contains("Как выглядит противник") && roundPrompt.contains("Вы побеждаете"))
        assertEquals(1, w.llm.prompts.count { it.contains("впервые видит противника") })
    }

    @Test fun pagesBehindChoicesAreWrittenWhileReading() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val choices = w.saves.state(g)!!.gamebook!!.choices
        val wrote = w.game.writeAhead(g, GameSettings(), w.game.epoch.get())
        println("НАПЕРЁД: выборов ${choices.size}, написано страниц $wrote")
        assertEquals(choices.size, wrote)
        // Второй раз на той же странице писать нечего.
        assertEquals(0, w.game.writeAhead(g, GameSettings(), w.game.epoch.get()))
        // Выбор открывает готовую страницу: кубики этого выбора фон знал заранее.
        val calls = w.llm.prompts.size
        val r = w.game.gamebookTurn(g, choices.first { it.kind == "search" }.id)
        assertTrue(r.cached, "страница уже написана фоном"); assertEquals(calls, w.llm.prompts.size)
    }

    @Test fun backgroundStopsWhenThePlayerChooses() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        val my = w.game.epoch.get()
        w.game.interruptBackground("search")
        assertEquals(0, w.game.writeAhead(g, GameSettings(), my), "игрок уже выбрал — фон ничего не пишет")
        // Экономичный режим и выключенный переключатель — без фона.
        assertEquals(0, w.game.writeAhead(g, GameSettings(economy = true), w.game.epoch.get()))
        val before = w.llm.prompts.size
        w.game.betweenTurns(g, GameSettings(ahead = false))
        assertEquals(before, w.llm.prompts.size)
    }

    @Test fun preparationPagesAreLonger() = World().use { w ->
        val live = GameSettings(gamebook = true, rich = true); val prep = live.copy(prep = true)
        assertEquals(4 to 6, live.sentences); assertEquals(7 to 10, prep.sentences)
        assertTrue(prep.maxTokens >= 2 * live.maxTokens && prep.loreChars >= 2 * live.loreChars)
        assertEquals(10, Regex("sent").findAll(GrammarBuilder.build(emptyList(), prep).substringBefore("\n")).count() + 1)
        val book = w.addSample()
        w.game.prepareQuest(book, "Арсений", "странник", "canon", true, runs = 1)
        val p = pagePrompts(w.llm)
        assertTrue(p.isNotEmpty() && p.all { it.contains("7-10 предложений") || it.contains("сразу после стычки") }, "страницы подготовки — 7–10 предложений (кроме страниц после стычки)")
    }

    @Test fun separateModelWritesThePreparation() = World().use { w ->
        val book = w.addSample()
        val big = FakeLlm(arrayListOf())
        w.game.prepareQuest(book, "Арсений", "странник", "canon", true, runs = 1, prepModel = big)
        println("ПОДГОТОВКА БОЛЬШОЙ МОДЕЛЬЮ: её вызовов ${big.prompts.size}, основной ${w.llm.prompts.size}")
        assertTrue(big.prompts.size >= 5); assertEquals(0, w.llm.prompts.size, "основная модель в подготовке не участвует")
        // После подготовки пишет снова основная модель.
        val g = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        val bigCalls = big.prompts.size
        assertNotNull(w.game.describe(w.saves.state(g)!!, "place", "Подвал без окон"))
        assertEquals(bigCalls, big.prompts.size); assertEquals(1, w.llm.prompts.size)
    }
}
