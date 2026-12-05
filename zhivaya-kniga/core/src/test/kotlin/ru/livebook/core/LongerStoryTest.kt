package ru.livebook.core

import ru.livebook.core.game.GamebookEngine
import ru.livebook.core.game.WorldCheck
import ru.livebook.core.model.Combat
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Text
import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import kotlin.test.assertNull
import kotlin.test.assertNotNull

/** Версия 1.4: длина приключения, поручения, покупка припасов, события в пути, проверки текста. */
class LongerStoryTest {
    private fun World.start(length: Int = 1, vararg dice: Int = intArrayOf(4, 3, 4, 3)): String =
        game.newGame(addSample(), "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(*dice), length = length)
    private fun World.put(g: String, f: (GameState) -> GameState) = db.exec("UPDATE game SET state=? WHERE id=?", f(saves.state(g)!!).toJson(), g)
    private fun World.gb(g: String) = saves.state(g)!!.gamebook!!
    private fun World.refresh(g: String) = put(g) { s -> s.copy(gamebook = s.gamebook!!.copy(choices = GamebookEngine.choices(s))) }

    @Test fun errandIsOfferedTakenDoneAndRewarded() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        assertTrue(w.gb(g).choices.none { it.kind == "errand" }, "помощь предлагают тем, кого уже расспросили")
        w.game.gamebookTurn(g, "talk:mira")
        val offer = w.gb(g).choices.single { it.kind == "errand" }
        assertEquals("Предложить помощь: Мира", offer.label)
        val took = w.game.gamebookTurn(g, offer.id)
        val e = took.state.gamebook!!.errands.single()
        println("ПОРУЧЕНИЕ: ${GamebookEngine.errandTitle(e)}")
        assertEquals("Мира", e.giver); assertEquals("active", e.status)
        assertTrue(took.state.quests.any { it.id == "errand:mira" && it.status == "active" }, "поручение видно в списке целей")
        assertTrue(w.llm.prompts.last().contains("Мира просит вас"), "модель знает, о чём просят")
        assertTrue(took.state.gamebook!!.choices.none { it.kind == "errand" }, "одно поручение от персонажа")
        // Выполняем: идём туда (или к тому), куда просили.
        if (e.kind == "visit") {
            val go = w.gb(g).choices.first { it.kind == "go" && it.target == e.target }
            val r = w.game.gamebookTurn(g, go.id, rng = Dice(6, 6, 6, 6, 6, 6))
            if (r.state.gamebook!!.combat != null) w.put(g) { s -> s.copy(gamebook = s.gamebook!!.copy(combat = null)) }
            assertEquals("done", w.gb(g).errands.single().status)
            w.put(g) { s -> s.copy(location = "Трактир «Лисья свеча»") }; w.refresh(g)
        } else {
            val to = w.saves.state(g)!!.findNpc(e.target)!!
            w.put(g) { s -> s.copy(location = to.lastSeen) }; w.refresh(g)
            val d = w.gb(g).choices.single { it.kind == "deliver" }
            w.game.gamebookTurn(g, d.id)
            assertEquals("done", w.gb(g).errands.single().status)
            w.put(g) { s -> s.copy(location = "Трактир «Лисья свеча»") }; w.refresh(g)
        }
        val before = w.saves.state(g)!!
        val report = w.gb(g).choices.single { it.kind == "report" }
        val r = w.game.gamebookTurn(g, report.id, rng = Dice(4))
        assertEquals("rewarded", r.state.gamebook!!.errands.single().status)
        assertTrue(r.state.quests.single { it.id == "errand:mira" }.status == "done")
        val gotSomething = r.state.hero.gold > before.hero.gold || r.state.gamebook!!.provisions > before.gamebook!!.provisions || r.state.gamebook!!.luckMax > before.gamebook!!.luckMax
        assertTrue(gotSomething, "награда: монеты, припасы или удача — ${r.notes}")
        assertTrue(r.state.findNpc("Мира")!!.relation >= 3)
        assertTrue(r.state.gamebook!!.choices.none { it.kind == "report" || it.kind == "errand" })
    }

    @Test fun deliveringAMessageMovesTheStory() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        // Весточка для того, кого герой уже встретил в другом месте.
        val st = w.saves.state(g)!!
        val other = st.characters.first { it.name != "Мира" }
        w.put(g) { s -> s.copy(characters = s.characters.map { if (it.id == other.id) it.copy(lastSeen = "Северные ворота") else it },
            gamebook = s.gamebook!!.copy(errands = listOf(ru.livebook.core.model.Errand("Мира", "deliver", other.name)))) }
        w.put(g) { s -> s.copy(location = "Северные ворота", knownLocations = (s.knownLocations + "Северные ворота").distinct()) }; w.refresh(g)
        val clues = w.saves.state(g)!!.usedClues.size
        val d = w.gb(g).choices.single { it.kind == "deliver" }
        assertEquals("Передать весточку: ${other.name}", d.label)
        val r = w.game.gamebookTurn(g, d.id)
        assertTrue(r.beat.startsWith("в сцене всплывает зацепка"), "адресат делится новостью: ${r.beat}")
        assertEquals(clues + 1, r.state.usedClues.size)
        assertEquals("done", r.state.gamebook!!.errands.single().status)
    }

    @Test fun provisionsCanBeBought() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        w.put(g) { s -> s.copy(hero = s.hero.copy(gold = 7)) }; w.refresh(g)
        val buy = w.gb(g).choices.single { it.kind == "buy" }
        assertTrue(buy.label.startsWith("Купить припасы за 3 монеты"))
        val food = w.gb(g).provisions
        val r = w.game.gamebookTurn(g, buy.id)
        assertEquals(4, r.state.hero.gold); assertEquals(food + 1, r.state.gamebook!!.provisions)
        w.put(g) { s -> s.copy(hero = s.hero.copy(gold = 2)) }; w.refresh(g)
        assertTrue(w.gb(g).choices.none { it.kind == "buy" }, "без денег не купить")
    }

    @Test fun roadEventsHappenOnTheWayBack() = World().use { w ->
        val g = w.start(); w.game.gamebookTurn(g, "start")
        // Вернёмся в трактир из уже знакомого места: каждый первый бросок — «событие есть», второй — какое.
        val kinds = HashMap<Int, String>()
        for (ev in 1..6) {
            w.put(g) { s -> s.copy(location = "Северные ворота", hero = s.hero.copy(hp = s.hero.maxHp),
                gamebook = s.gamebook!!.copy(combat = null, visited = (s.gamebook!!.visited + "Северные ворота").distinct())) }; w.refresh(g)
            val back = w.gb(g).choices.first { it.kind == "go" && it.target.contains("Лисья свеча") }
            val before = w.saves.state(g)!!
            val r = w.game.gamebookTurn(g, back.id, rng = Dice(1, ev, 3, 3))
            kinds[ev] = r.notes.single()
            println("В ПУТИ $ev: ${r.notes.single()}")
            assertTrue(r.notes.single().startsWith("В пути"), r.notes.single())
            when (ev) {
                1 -> { assertTrue(r.state.gamebook!!.combat != null); assertTrue(w.llm.prompts.last().contains("из засады")) }
                2 -> assertTrue(r.beat.isNotEmpty(), "путник приносит новость")
                3 -> assertEquals(before.gamebook!!.provisions + 1, r.state.gamebook!!.provisions)
                4 -> assertEquals(before.hero.gold + 3, r.state.hero.gold)
                5 -> assertEquals(before.gamebook!!.luck - 1, r.state.gamebook!!.luck)
                6 -> assertTrue(r.state.gamebook!!.luck >= before.gamebook!!.luck)
            }
        }
        // Нет события: бросок «не выпало».
        w.put(g) { s -> s.copy(location = "Северные ворота", gamebook = s.gamebook!!.copy(combat = null)) }; w.refresh(g)
        val quiet = w.game.gamebookTurn(g, w.gb(g).choices.first { it.kind == "go" && it.target.contains("Лисья свеча") }.id, rng = Dice(6))
        assertFalse(quiet.notes.joinToString().contains("В пути"))
    }

    @Test fun shortAdventureHasNoErrandsAndNoRoadEvents() = World().use { w ->
        val g = w.start(length = 0); w.game.gamebookTurn(g, "start"); w.game.gamebookTurn(g, "talk:mira")
        w.put(g) { s -> s.copy(hero = s.hero.copy(gold = 9)) }; w.refresh(g)
        assertTrue(w.gb(g).choices.none { it.kind == "errand" || it.kind == "buy" })
        w.put(g) { s -> s.copy(location = "Северные ворота", gamebook = s.gamebook!!.copy(visited = (s.gamebook!!.visited + "Северные ворота").distinct())) }; w.refresh(g)
        val r = w.game.gamebookTurn(g, w.gb(g).choices.first { it.kind == "go" && it.target.contains("Лисья свеча") }.id, rng = Dice(1, 1))
        assertFalse(r.notes.joinToString().contains("В пути"))
        assertEquals(0, w.gb(g).length)
        // Сохранения версии 1.3 (без поля длины) открываются как обычное приключение.
        val old = w.saves.state(g)!!.toJson().replace("\"length\":0,", "")
        assertEquals(1, GameState.fromJson(old).gamebook!!.length)
    }

    /** Простой игрок-бот: бой — бить; иначе всё новое; поручения берёт и выполняет. */
    private fun play(w: World, length: Int, seed: Int): Pair<Int, Boolean> {
        val g = w.game.newGame(w.addSample(), "Арсений", "странник", "canon", true, gamebook = true, rng = Random(seed), length = length)
        w.game.gamebookTurn(g, "start")
        val rng = Random(seed * 31)
        var turns = 0; val path = ArrayList<String>()
        while (turns < 200) {
            val s = w.saves.state(g)!!; val gb = s.gamebook!!
            if (gb.won || gb.dead) break
            val cs = gb.choices
            val errandPlace = gb.errands.firstOrNull { it.kind == "visit" && it.status == "active" }?.target
            val errandWho = gb.errands.firstOrNull { it.kind == "deliver" && it.status == "active" }?.let { e -> s.findNpc(e.target)?.lastSeen }
            val giverAt = gb.errands.firstOrNull { it.status == "done" }?.let { e -> s.findNpc(e.giver)?.lastSeen }
            // Осторожный игрок: при малой Силе бежит из боя, ест и докупает еду.
            val c = cs.firstOrNull { it.kind == "flee" && s.hero.hp <= 6 } ?: cs.firstOrNull { it.kind == "strike" } ?: cs.firstOrNull { it.kind == "eat" }
                ?: cs.firstOrNull { it.kind == "buy" && gb.provisions < 2 }
                ?: cs.firstOrNull { it.kind == "report" } ?: cs.firstOrNull { it.kind == "deliver" } ?: cs.firstOrNull { it.kind == "talk" && it.label.startsWith("Расспросить") }
                ?: cs.firstOrNull { it.kind == "errand" } ?: cs.firstOrNull { it.kind == "search" } ?: cs.firstOrNull { it.label.startsWith("Открыть ключом") }
                ?: listOfNotNull(giverAt, errandWho, errandPlace).firstNotNullOfOrNull { t -> cs.firstOrNull { it.kind == "go" && it.target == t } }
                ?: cs.firstOrNull { it.kind == "go" && !it.label.contains("заперто") && it.target !in gb.visited }
                ?: cs.firstOrNull { it.kind == "wait" } ?: cs.firstOrNull { it.kind == "go" && !it.label.contains("заперто") } ?: cs.first()
            val r = w.game.gamebookTurn(g, c.id, rng = rng); turns++
            path += "${c.label} [гл.${r.state.stage + 1}, зацепок ${r.state.usedClues.size}, Сила ${r.state.hero.hp}]"
        }
        val gb = w.gb(g); val fin = w.saves.state(g)!!
        println("ДЛИНА $length партия $seed: ходов $turns, ${if (gb.won) "победа" else if (gb.dead) "гибель" else "не закончена"}; глава ${fin.stage + 1}, зацепок ${fin.usedClues.size}, мест ${gb.visited.size} из ${fin.knownLocations.size}, заперто ${fin.lockedLocations}, поручения ${gb.errands.map { it.status }}, побед в боях ${gb.kills}")
        if (seed == 1 || !gb.won) println("ДЛИНА $length ПУТЬ $seed: " + path.takeLast(40).joinToString(" → "))
        return turns to gb.won
    }

    @Test fun longerAdventuresTakeLonger() {
        val res = (0..2).associateWith { len -> World().use { w -> (1..6).map { play(w, len, it) } } }
        for ((len, r) in res) println("ДЛИНА $len: ходов ${r.map { it.first }}, побед ${r.count { it.second }} из ${r.size}")
        fun avg(len: Int) = res[len]!!.filter { it.second }.map { it.first }.average()
        for (len in 0..2) assertTrue(res[len]!!.count { it.second } >= 3, "длина $len: побед ${res[len]!!.count { it.second }}")
        assertTrue(avg(0) < avg(1) && avg(1) < avg(2), "короткое ${avg(0)}, обычное ${avg(1)}, длинное ${avg(2)}")
        assertTrue(avg(2) >= avg(0) * 1.8, "длинное заметно длиннее короткого")
    }

    @Test fun pageWithAWrongWorldThingOrTheHerosNameIsCleaned() = World().use { w ->
        val book = w.addSample()
        assertEquals(listOf("пистолет"), WorldCheck.alien(w.books, book, "У Миры на поясе висел пистолет."))
        assertTrue(WorldCheck.alien(w.books, book, "Поездка к воротам заняла час, поезда здесь не ходят.").single() == "поезда")
        assertTrue(WorldCheck.alien(w.books, book, "Вы берёте старый меч и фонарь.").isEmpty())
        // Модель переписала в текст само задание (длинная партия на Qwen3.5-2B); в реплике «Расскажи…» — законно.
        assertNotNull(WorldCheck.instruction("Ваш бой окончен, и его исход уже описан — расскажи, что было сразу после схватки."))
        assertEquals("опиши", WorldCheck.instruction("Опиши, что вы видите вокруг."))
        assertNull(WorldCheck.instruction("«Расскажи, что ты видел у ворот», — просит Велена."))
        assertEquals("Вы стояли у края проёма. Плащ стоил три монеты.", ru.livebook.core.llm.ResponseParser.parse("Вы стоили у края проёма. Плащ стоил три монеты.", "ждать").narrative)
        // «Батарея» — слово из нашего времени, но в «Воротах мха» есть «кристаллическая батарея» голема: в этой книге оно своё.
        assertTrue(WorldCheck.alien(w.books, book, "Внутри голема что-то звенит, словно батарея.").isEmpty(), "слово есть в самой книге")
        assertTrue(WorldCheck.namesHero("Арсений медленно идёт к стойке.", "Арсений", listOf("Мира")))
        assertFalse(WorldCheck.namesHero("Вы медленно идёте к стойке.", "Арсений", listOf("Мира")))
        // Страница: предложение с пистолетом и с именем героя вырезается — и не показывается, и не сохраняется.
        val g = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        w.game.gamebookTurn(g, "start")
        w.replies.add("Мира поднимает голову от стойки и смотрит на вас. У неё за поясом торчит пистолет. Арсений кивает ей в ответ. Вы садитесь у окна и ждёте, что она скажет. «Здесь пропадают люди», — тихо говорит Мира.")
        val r = w.game.gamebookTurn(g, "talk:mira")
        assertFalse(r.narrative.contains("пистолет")); assertFalse(r.narrative.contains("Арсений кивает"))
        assertTrue(r.narrative.contains("Вы садитесь у окна"))
        assertTrue(r.filtered.any { it.startsWith("вещь не из мира книги") }, r.filtered.toString())
    }

    @Test fun pageStaysInsideTheBook() = World().use { w ->
        val book = w.addSample()
        // Персонаж, которого нет рядом, — только если о нём не говорят факты страницы; «мир» — не «Мира».
        assertEquals("Борин", WorldCheck.absent("Борин выходит из-за стойки.", listOf("Мира", "Борин"), listOf("Мира"), "расспросить Миру"))
        assertNull(WorldCheck.absent("Мира выходит из-за стойки.", listOf("Мира", "Борин"), listOf("Мира"), ""))
        assertNull(WorldCheck.absent("Борин, по словам хозяйки, стоит у ворот.", listOf("Мира", "Борин"), listOf("Мира"), "У северных ворот стоял старый страж Борин."))
        assertNull(WorldCheck.absent("Тайны этого мира пугают вас.", listOf("Мира"), emptyList(), ""))
        // Оружие, которого у героя нет.
        assertEquals("стреляли", WorldCheck.unarmed("Вы стреляли, но голем не упал.", listOf("потёртый плащ")))
        assertNull(WorldCheck.unarmed("Вы стреляли из лука.", listOf("охотничий лук")))
        assertNotNull(WorldCheck.unarmed("Ваш меч звенит о камень.", listOf("ржавый ключ")))
        assertNull(WorldCheck.unarmed("Ваш меч звенит о камень.", listOf("короткий меч")))
        assertNull(WorldCheck.unarmed("Стрелы лежат на полу, вы обходите их.", emptyList()))
        // Имя, которого нет в книге; «Вы» с заглавной и имена из книги законны.
        assertEquals("Белгород", WorldCheck.invented(w.books, book, "Вы идёте по дороге в Белгород.", listOf("Арсений")))
        assertNull(WorldCheck.invented(w.books, book, "Вы видите, как Мира наливает вам воды.", listOf("Арсений")))
        assertNull(WorldCheck.invented(w.books, book, "Вам кажется, что Вы здесь уже были.", listOf("Арсений")))
        // Искажённое имя героя тоже ловится.
        assertTrue(WorldCheck.namesHero("Борин шагнул к Арсенею.", "Арсений", listOf("Мира", "Борин")))
        // Страница целиком: лишние предложения вырезаются, остальное остаётся.
        val g = w.game.newGame(book, "Арсений", "странник", "canon", true, gamebook = true, rng = Dice(4, 3, 4, 3))
        w.game.gamebookTurn(g, "start")
        w.replies.add("Мира смотрит на вас. Вы стреляли в темноту, но никого не задели. Мира говорит, что дорога в Белгород закрыта. Вы садитесь у окна и ждёте. «Здесь пропадают люди», — тихо говорит Мира.")
        val r = w.game.gamebookTurn(g, "talk:mira")
        println("ВЫРЕЗАНО: ${r.filtered}\nОСТАЛОСЬ: ${r.narrative}")
        assertFalse(r.narrative.contains("стреляли")); assertFalse(r.narrative.contains("Белгород"))
        assertTrue(r.narrative.contains("Вы садитесь у окна") && r.narrative.contains("Мира смотрит на вас"))
        assertTrue(r.filtered.any { it.startsWith("оружия у героя нет") } && r.filtered.any { it.startsWith("имени нет в книге") }, r.filtered.toString())
        // Персонаж из другого места на странице не появляется.
        val s = w.saves.state(g)!!
        val away = s.characters.first { s.nearbyNpcs().none { n -> n.name == it.name } }
        w.replies.add("Мира кивает вам. ${away.name} входит в трактир и садится рядом. Вы молча слушаете ветер за окном.")
        val r2 = w.game.gamebookTurn(g, w.gb(g).choices.first { it.kind == "talk" }.id)
        println("ВЫРЕЗАНО 2: ${r2.filtered}\nОСТАЛОСЬ 2: ${r2.narrative}\nЗАЦЕПКА 2: ${r2.beat}\nПЕРСОНАЖИ: ${s.characters.map { it.name + "@" + it.lastSeen }}")
        // Если о персонаже говорит зацепка этой страницы, упоминать его законно; иначе предложение вырезается.
        if (Text.mentions(r2.beat, away.name)) assertTrue(r2.narrative.contains(away.name))
        else { assertFalse(r2.narrative.contains(away.name)); assertTrue(r2.filtered.any { it.startsWith("персонажа нет рядом") }, r2.filtered.toString()) }
        assertTrue(r2.narrative.contains("Мира кивает вам") && r2.narrative.contains("ветер за окном"))
        // Страница без зацепки: тот же персонаж появиться не может.
        w.replies.add("Вы осматриваете углы трактира. ${away.name} стоит рядом с вами и молчит. Под лавкой пусто.")
        val r3 = w.game.gamebookTurn(g, w.gb(g).choices.first { it.kind == "search" }.id)
        println("ВЫРЕЗАНО 3: ${r3.filtered}\nОСТАЛОСЬ 3: ${r3.narrative}\nЗАЦЕПКА 3: ${r3.beat}")
        assertFalse(Text.mentions(r3.beat, away.name))
        assertFalse(r3.narrative.contains(away.name)); assertTrue(r3.filtered.any { it.startsWith("персонажа нет рядом") }, r3.filtered.toString())
    }
}
