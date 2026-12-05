package ru.livebook.core

import ru.livebook.core.game.Checks
import ru.livebook.core.model.Combat
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Gamebook
import ru.livebook.core.model.Hero
import ru.livebook.core.model.Item
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** Сюжетные проверки: что герой может сделать, решают его вещи; исход — бросок и обстоятельства. */
class ChecksTest {
    private fun hero(vararg items: String, place: String = "Трактир", wounds: Int = 0) =
        GameState(bookId = "b", hero = Hero("Арсений", "странник"), location = place, inventory = items.mapIndexed { i, n -> Item("i$i", n) }, gamebook = Gamebook(wounds = wounds))

    @Test fun rollHasThreeOutcomes() {
        assertEquals(2, Checks.Roll(5, 4, emptyList()).tier); assertEquals(1, Checks.Roll(4, 4, emptyList()).tier); assertEquals(1, Checks.Roll(3, 3, emptyList()).tier); assertEquals(0, Checks.Roll(3, 2, emptyList()).tier)
        val r = Checks.roll(Dice(4, 4), listOf(Checks.Mod("старый пистолет", 1), Checks.Mod("засада", -1), Checks.Mod("ничего", 0)))
        assertEquals("Выстрел: 4 + 4 + 1 (старый пистолет) − 1 (засада) = 8 — получилось, но есть цена.", Checks.rollText("Выстрел", r))
    }

    @Test fun whatTheHeroCarriesDecides() {
        assertTrue(Checks.melee(hero("потёртый плащ", "лукошко", "ножны")).bare, "лукошко — не лук, ножны — не нож")
        assertNull(Checks.bow(hero("лукошко")))
        assertTrue(Checks.melee(hero("ржавый ключ", "короткий меч")).heavy)
        assertEquals("охотничий нож", Checks.melee(hero("охотничий нож")).name)
        assertTrue(Checks.melee(hero("серебряный кинжал")).silver)
        assertEquals("кремнёвый пистолет", Checks.firearm(hero("кремнёвый пистолет")))
        assertEquals("охотничье ружьё", Checks.firearm(hero("охотничье ружьё")))
        assertNull(Checks.fireAmmo(hero("кремнёвый пистолет")), "пистолет без пуль не стреляет")
        assertEquals("смоляной факел", Checks.fire(hero("смоляной факел"))); assertTrue(Checks.burnsOut("смоляной факел")); assertTrue(!Checks.burnsOut("масляный фонарь"))
        assertEquals("тонкая отмычка", Checks.lockTool(hero("охотничий нож", "тонкая отмычка")), "отмычка лучше ножа")
        assertEquals("моток верёвки", Checks.rope(hero("моток верёвки")))
        assertEquals("бинты", Checks.bandage(hero("бинты")))
        // Кончившийся боезапас не считается.
        assertNull(Checks.fireAmmo(hero().copy(inventory = listOf(Item("a", "патроны", 0)))))
    }

    @Test fun gunsFromTheBookComeLoaded() {
        val pistol = Checks.ammoFor(hero("кремнёвый пистолет"), setOf("пул", "порох"))
        assertEquals(listOf(Item("ammo", "пули", 3)), pistol)
        assertEquals("патроны", Checks.ammoFor(hero("наган"), setOf("патрон")).single().name)
        assertEquals("заряды", Checks.ammoFor(hero("бластер"), emptySet()).single().name)
        assertEquals(Item("arrows", "стрелы", 5), Checks.ammoFor(hero("охотничий лук"), emptySet()).single())
        assertEquals("арбалетные болты", Checks.ammoFor(hero("тяжёлый арбалет"), emptySet()).single().name)
        assertTrue(Checks.ammoFor(hero("кремнёвый пистолет", "пули"), setOf("пул")).isEmpty(), "свои пули уже есть")
        assertTrue(Checks.ammoFor(hero("короткий меч"), setOf("пул")).isEmpty())
    }

    @Test fun enemyMentionIsFoundByTheMainWord() {
        assertTrue(Checks.named("Паук уже залетел в дом мельницы.", "огромный паук"))
        assertTrue(Checks.named("Вы смотрите на паука.", "огромный паук"))
        assertTrue(!Checks.named("Вы смотрите на огромную дверь.", "огромный паук"), "прилагательное — не противник")
        assertTrue(Checks.named("Из-за камня выходит голем.", "глиняный голем"))
        assertTrue(Checks.named("Бродяга скалится.", "бродяга с ножом"))
    }

    @Test fun enemiesHaveTraits() {
        assertEquals(setOf("tough", "armored"), Checks.traits("глиняный голем"))
        assertEquals(setOf("fast", "beast"), Checks.traits("волк"))
        assertTrue("human" in Checks.traits("разбойник") && "human" in Checks.traits("бродяга с ножом"))
        assertTrue("undead" in Checks.traits("призрак"))
        assertEquals(1, Checks.hits("волк", 0)); assertEquals(2, Checks.hits("глиняный голем", 0)); assertEquals(3, Checks.hits("глиняный голем", 4))
    }

    @Test fun circumstancesChangeTheOdds() {
        assertTrue(Checks.common(hero(place = "Нижний погреб"), 0).any { it.label == "темно, нет света" && it.value == -1 })
        assertTrue(Checks.common(hero("сальных свечей", place = "Нижний погреб"), 0).isEmpty(), "со свечой не темно")
        assertTrue(Checks.common(hero(), 1).isEmpty(), "лёгкая рана не мешает")
        assertEquals(listOf(Checks.Mod("тяжёлая рана", -1)), Checks.common(hero(), 2))
        val d = Checks.describe(hero("кремнёвый пистолет", "пули", "смоляной факел").let { it.copy(inventory = it.inventory.map { i -> if (i.name == "пули") i.copy(qty = 3) else i }) }, Combat("волк"))
        println("ЛИСТ: $d")
        assertTrue(d.contains("зверь: боится огня") && d.contains("кремнёвый пистолет (пули: 3)") && d.contains("смоляной факел"), d)
        assertEquals("цел", Checks.condition(0)); assertEquals("тяжело ранен", Checks.condition(2))
    }
}
