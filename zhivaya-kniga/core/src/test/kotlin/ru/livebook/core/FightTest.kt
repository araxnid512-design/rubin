package ru.livebook.core

import ru.livebook.core.game.Fight
import ru.livebook.core.model.Combat
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Hero
import ru.livebook.core.model.Item
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** Технический бой: исход раунда зависит от оружия, брони, света, ран, засады и свойств противника. */
class FightTest {
    private fun hero(vararg items: String, place: String = "Трактир", hp: Int = 18) =
        GameState(bookId = "b", hero = Hero("Арсений", "странник", hp = hp, maxHp = 18), location = place, inventory = items.mapIndexed { i, n -> Item("i$i", n) })

    @Test fun weaponComesFromTheInventory() {
        assertEquals("голые руки", Fight.weapon(hero("потёртый плащ", "лукошко", "ножны")).name, "лукошко — не лук, ножны — не нож")
        assertEquals(3, Fight.weapon(hero("ржавый ключ", "короткий меч")).dmg)
        assertEquals(2, Fight.weapon(hero("охотничий нож")).dmg)
        assertTrue(Fight.weapon(hero("серебряный кинжал")).silver)
        assertTrue(Fight.weapon(hero("охотничий лук")).ranged)
        assertEquals(listOf("кольчуга", "деревянный щит"), Fight.armor(hero("кольчуга", "деревянный щит", "латунный ключ")))
    }

    @Test fun roundDependsOnCircumstances() {
        val wolf = Combat("волк", 7, 6)
        // Меч: урон 3. Дубль у героя — точный удар +1.
        val sword = Fight.round(hero("короткий меч"), 10, wolf.copy(round = 1), Dice(5, 4, 1, 2), null)
        assertEquals(3, sword.dmgFoe, sword.note)
        assertEquals(4, Fight.round(hero("короткий меч"), 10, wolf.copy(round = 1), Dice(5, 5, 1, 2), null).dmgFoe)
        // Тёмное подземелье без света: −2 к удару; со свечой — без штрафа.
        val dark = Fight.round(hero(place = "Нижний погреб"), 10, wolf.copy(round = 1), Dice(3, 2, 4, 3), null)
        assertTrue(dark.note.contains("темно, нет света") && dark.dmgHero > 0, dark.note)
        val lit = Fight.round(hero("сальных свечей", place = "Нижний погреб"), 10, wolf.copy(round = 1), Dice(3, 3, 3, 3), null)
        assertFalse(lit.note.contains("темно"), lit.note)
        // Засада: противник +2 в первом раунде. Быстрый волк: ещё +1.
        val ambush = Fight.round(hero("короткий меч"), 10, wolf.copy(ambush = true), Dice(4, 3, 5, 3), null)
        assertTrue(ambush.note.contains("+ 2 (засада)") && ambush.note.contains("+ 1 (быстрый)") && ambush.dmgHero > 0, ambush.note)
        assertTrue(ambush.text.contains("врасплох"), ambush.text)
        // Броня и щит снимают по 1 урона, но не меньше 1. Голем бьёт тяжело: 3.
        val golem = Combat("глиняный голем", 9, 10, 1)
        assertEquals(3, Fight.round(hero(), 10, golem, Dice(1, 2, 6, 5), null).dmgHero)
        assertEquals(1, Fight.round(hero("кольчуга", "щит"), 10, golem, Dice(1, 2, 6, 5), null).dmgHero)
        // Нежить: обычное оружие −1, серебро +1.
        val ghost = Combat("призрак", 6, 6, 1)
        assertEquals(2, Fight.round(hero("короткий меч"), 10, ghost, Dice(5, 4, 1, 2), null).dmgFoe)
        assertEquals(3, Fight.round(hero("серебряный кинжал"), 10, ghost, Dice(5, 4, 1, 2), null).dmgFoe)
        // Яд: при ранении кубик 1–2 — ещё −1.
        val spider = Combat("огромный паук", 9, 6, 1)
        assertEquals(3, Fight.round(hero(), 8, spider, Dice(1, 2, 6, 4, 1), null).dmgHero)
        assertEquals(2, Fight.round(hero(), 8, spider, Dice(1, 2, 6, 4, 5), null).dmgHero)
        // Раны: при Силе не больше трети — −1 к удару.
        assertTrue(Fight.round(hero(hp = 5), 10, wolf.copy(round = 1), Dice(3, 3, 3, 3), null).note.contains("(раны)"))
        // Колдун отнимает удачу.
        assertEquals(1, Fight.round(hero(), 8, Combat("колдун", 9, 7, 1), Dice(1, 2, 6, 4), null).luckLoss)
    }

    @Test fun fleeIsASkillCheck() {
        assertEquals(1, Fight.flee(10, Combat("разбойник", 7, 6, 1), Dice(3, 4)).first)
        assertEquals(3, Fight.flee(10, Combat("разбойник", 7, 6, 1), Dice(6, 5)).first)
        // Быстрого волка обогнать труднее: Ловкость −2.
        assertEquals(3, Fight.flee(10, Combat("волк", 7, 6, 1), Dice(5, 4)).first)
    }

    @Test fun roundTextIsVariedAndSpeaksToTheReader() {
        val texts = (1..6).map { k -> Fight.round(hero("короткий меч"), 10, Combat("разбойник", 7, 12, k), Dice(k, 4, 1, 2), null).text }
        println("ТЕКСТЫ РАУНДОВ:\n" + texts.joinToString("\n"))
        assertTrue(texts.distinct().size >= 3, "фразы раундов разнообразны")
        assertTrue(texts.all { it.contains("вы", ignoreCase = true) || it.contains("Вы") })
        assertTrue(texts.none { it.contains("Арсений") }, "героя не называют по имени")
    }
}
