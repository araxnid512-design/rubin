package ru.livebook.core.game

import ru.livebook.core.model.Combat
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Item
import ru.livebook.core.model.Text
import kotlin.random.Random

/**
 * Сюжетные проверки вместо характеристик. У героя нет ни Ловкости, ни Силы, ни Удачи: что он может сделать, решают сюжет и его вещи
 * (есть пистолет и патроны — можно выстрелить; есть факел — можно отпугнуть зверя; есть отмычка — можно вскрыть замок).
 * Исход решает бросок двух кубиков плюс обстоятельства (вещи, свет, раны, шум, засада, свойства противника):
 * 9 и больше — получилось; 6–8 — получилось, но есть цена (шум, рана, потерянная вещь); 5 и меньше — не вышло, и это имеет последствия.
 * Шум привлекает врагов: громкое действие аукнется засадой по дороге.
 */
object Checks {
    data class Mod(val label: String, val value: Int)
    data class Roll(val a: Int, val b: Int, val mods: List<Mod>) {
        val total get() = a + b + mods.sumOf { it.value }
        /** 2 — получилось, 1 — получилось, но есть цена, 0 — не вышло. */
        val tier get() = when { total >= 9 -> 2; total >= 6 -> 1; else -> 0 }
    }

    fun roll(rng: Random, mods: List<Mod>): Roll = Roll(GamebookEngine.d6(rng), GamebookEngine.d6(rng), mods.filter { it.value != 0 })

    private fun sign(v: Int) = if (v >= 0) "+ $v" else "− ${-v}"
    fun rollText(what: String, r: Roll): String =
        "$what: ${r.a} + ${r.b}${r.mods.joinToString("") { " ${sign(it.value)} (${it.label})" }} = ${r.total} — ${when (r.tier) { 2 -> "получилось"; 1 -> "получилось, но есть цена"; else -> "не вышло" }}."

    const val RULES = "Исход решает бросок двух кубиков и обстоятельства: вещи, свет, раны, шум. 9 и больше — получилось, 6–8 — получилось, но есть цена, 5 и меньше — не вышло."

    /** Короткие слова сравниваются целиком (иначе «лук» совпал бы с «лукошком», «нож» — с «ножнами»). */
    fun hasWord(name: String, keys: List<String>): Boolean = Text.words(name).any { w -> keys.any { k0 -> val k = Text.norm(k0); if (k.length <= 4) w == k else w.startsWith(k) } }

    private val FIREARM = listOf("пистолет", "револьвер", "ружье", "ружья", "ружьем", "винтовк", "мушкет", "пищал", "карабин", "обрез", "наган", "маузер", "кольт", "бластер")
    private val BOW = listOf("лук", "луком", "арбалет", "самострел", "праща", "пращу")
    private val HEAVY_W = listOf("меч", "мечом", "сабля", "сабл", "шпага", "шпаг", "топор", "топором", "секир", "булав", "молот", "копье", "копья", "алебард", "палиц", "клинок", "клинка", "бердыш", "чекан", "тесак", "лом", "ломом")
    private val LIGHT_W = listOf("нож", "ножик", "кинжал", "кистен", "дубин", "посох", "кастет", "стилет", "серп", "рогатин", "ломик")
    private val FIRE = listOf("факел", "фонар", "свеча", "свечи", "свечу", "свечей", "свечой", "свечк", "лампа", "лампу", "лампад", "лучин", "светильн", "огарок", "огарка", "огниво", "спички", "спичк")
    private val BURNS_OUT = listOf("факел", "свеча", "свечи", "свечу", "свечей", "свечой", "свечк", "лучин", "огарок", "огарка", "спички", "спичк")
    private val LIGHT_SRC = listOf("фонар", "факел", "свеча", "свечи", "свечу", "свечей", "свечой", "свечк", "лампа", "лампу", "лампад", "лучин", "светильн", "огарок", "огарка")
    private val DARK = listOf("подземел", "погреб", "подвал", "пещер", "склеп", "усыпальн", "колодец", "колодц", "катакомб", "шахт", "туннел", "тоннел", "темниц", "грот", "лаз", "логов", "подземн", "крипт", "гробниц", "застенк", "трюм")
    private val LOCK_TOOLS = listOf("отмычк", "ломик", "лом", "проволок", "шпильк", "нож", "кинжал", "стилет", "отвертк")
    private val ROPE = listOf("верёвк", "веревк", "канат", "кошка", "лестниц")
    private val BANDAGE = listOf("бинт", "бинты", "бинтов", "бинтом", "повязк", "снадоб", "зелье", "зелья", "мазь", "настой", "травы", "аптечк", "лекарств", "бальзам")
    private val FIRE_AMMO = listOf("патрон", "пуля", "пули", "пуль", "заряд", "дробь")
    private val BOW_AMMO = listOf("стрел", "болты", "болтов", "камни", "камней")

    private val F_TOUGH = listOf("голем", "дракон", "демон", "чудовищ", "медвед", "робот", "механизм", "огр", "тролл", "великан")
    private val F_ARMORED = listOf("робот", "механизм", "солдат", "стражник", "наёмник", "наемник", "рыцар", "дракон", "латник", "голем")
    private val F_FAST = listOf("волк", "зверь", "пёс", "пес", "крыса", "крыс", "убийц", "вор", "гоблин", "рысь", "змея", "паук")
    private val F_UNDEAD = listOf("призрак", "скелет", "мертвец", "упыр", "нежит")
    private val F_BEAST = listOf("волк", "медвед", "змея", "змей", "паук", "крыса", "крыс", "пёс", "пес", "зверь", "тварь", "чудовищ", "дракон", "рысь", "кабан")
    private val F_HUMAN = listOf("разбойник", "бандит", "пират", "наёмник", "наемник", "солдат", "стражник", "охранник", "орк", "гоблин", "колдун", "ведьм", "убийц", "вор", "бродяг", "грабител", "рыцар", "контрабандист")

    /** Свойства противника по его названию. */
    fun traits(enemy: String): Set<String> = buildSet {
        if (hasWord(enemy, F_TOUGH)) add("tough"); if (hasWord(enemy, F_ARMORED)) add("armored"); if (hasWord(enemy, F_FAST)) add("fast")
        if (hasWord(enemy, F_UNDEAD)) add("undead"); if (hasWord(enemy, F_BEAST)) add("beast"); if (hasWord(enemy, F_HUMAN)) add("human")
    }

    private val TRAIT_LABEL = mapOf("tough" to "крепкий — с одного удара не свалить", "armored" to "в броне", "fast" to "быстрый — убежать трудно",
        "undead" to "нежить: обычное оружие берёт плохо, серебро и огонь — хорошо", "beast" to "зверь: боится огня", "human" to "с ним можно попробовать договориться")

    /** Сколько удачных ударов выдержит противник: обычный — один, крепкий — два; к концу книги — на один больше. */
    fun hits(enemy: String, stage: Int): Int = (if ("tough" in traits(enemy)) 2 else 1) + (if (stage >= 4) 1 else 0)

    data class Weapon(val name: String, val heavy: Boolean, val silver: Boolean, val bare: Boolean = false)
    private fun names(s: GameState) = s.inventory.filter { it.qty > 0 }.map { it.name }

    /** Лучшее оружие ближнего боя из вещей героя; без оружия — кулаки. */
    fun melee(s: GameState): Weapon {
        val all = names(s).mapNotNull { n ->
            val silver = Text.norm(n).contains("серебр")
            when { hasWord(n, HEAVY_W) -> Weapon(n, true, silver); hasWord(n, LIGHT_W) -> Weapon(n, false, silver); else -> null }
        }
        return all.maxWithOrNull(compareBy<Weapon>({ it.heavy }, { it.silver })) ?: Weapon("голые руки", false, false, bare = true)
    }

    fun firearm(s: GameState): String? = names(s).firstOrNull { hasWord(it, FIREARM) }
    fun bow(s: GameState): String? = names(s).firstOrNull { hasWord(it, BOW) }
    fun fireAmmo(s: GameState): Item? = s.inventory.firstOrNull { it.qty > 0 && hasWord(it.name, FIRE_AMMO) }
    fun bowAmmo(s: GameState): Item? = s.inventory.firstOrNull { it.qty > 0 && hasWord(it.name, BOW_AMMO) }
    fun fire(s: GameState): String? = names(s).firstOrNull { hasWord(it, FIRE) }
    fun burnsOut(name: String): Boolean = hasWord(name, BURNS_OUT)
    fun lockTool(s: GameState): String? = names(s).sortedBy { if (hasWord(it, listOf("отмычк"))) 0 else 1 }.firstOrNull { hasWord(it, LOCK_TOOLS) }
    fun rope(s: GameState): String? = names(s).firstOrNull { hasWord(it, ROPE) }
    fun bandage(s: GameState): String? = names(s).firstOrNull { hasWord(it, BANDAGE) }
    fun isKey(name: String): Boolean = Text.mentions(name, "ключ") || hasWord(name, listOf("отмычк"))
    fun hasLight(s: GameState): Boolean = names(s).any { hasWord(it, LIGHT_SRC) }
    fun isDark(place: String): Boolean = hasWord(place, DARK)

    /** Боезапас к найденному оружию: пистолет без патронов — просто железо, поэтому оружие из книги приходит заряженным. */
    fun ammoFor(s: GameState, bookText: Set<String>): List<Item> = buildList {
        if (firearm(s) != null && fireAmmo(s) == null)
            add(Item("ammo", when { "патрон" in bookText -> "патроны"; "пул" in bookText -> "пули"; else -> "заряды" }, 3))
        if (bow(s) != null && bowAmmo(s) == null) {
            val b = bow(s)!!
            add(if (hasWord(b, listOf("праща", "пращу"))) Item("stones", "камни для пращи", 6) else if (hasWord(b, listOf("арбалет", "самострел"))) Item("arrows", "арбалетные болты", 5) else Item("arrows", "стрелы", 5))
        }
    }

    fun condition(wounds: Int): String = when (wounds) { 0 -> "цел"; 1 -> "ранен"; 2 -> "тяжело ранен"; else -> "при смерти" }

    /** Общие обстоятельства любого действия: раны, темнота без света. */
    fun common(s: GameState, wounds: Int): List<Mod> = buildList {
        if (wounds >= 2) add(Mod("тяжёлая рана", -1))
        if (isDark(s.location) && !hasLight(s)) add(Mod("темно, нет света", -1))
    }

    /** Строка для листа героя: кто противник и что против него поможет. */
    fun describe(s: GameState, c: Combat): String {
        val t = traits(c.enemy)
        val parts = ArrayList<String>()
        if (t.isNotEmpty()) parts += t.mapNotNull { TRAIT_LABEL[it] }.joinToString("; ").replaceFirstChar { it.uppercase() }
        if (c.stamina >= 2) parts += "Выдержит ещё не один удар"
        val have = listOfNotNull(firearm(s)?.let { f -> fireAmmo(s)?.let { "$f (${it.name}: ${it.qty})" } ?: "$f без зарядов" },
            bow(s)?.let { b -> bowAmmo(s)?.let { "$b (${it.name}: ${it.qty})" } ?: "$b без стрел" }, melee(s).let { if (it.bare) null else it.name }, fire(s))
        parts += if (have.isEmpty()) "У вас ничего подходящего — только руки" else "Под рукой: " + have.joinToString(", ")
        if (isDark(s.location)) parts += if (hasLight(s)) "Темно, но у вас есть свет" else "Темно, а света нет: всё даётся труднее, зато легче укрыться"
        return parts.joinToString(". ") + "."
    }

    /**
     * Упомянут ли противник в тексте — по главному слову названия («паук» в «огромный паук», «голем» в «глиняный голем»):
     * прилагательные пропускаются, иначе «огромную дверь» сошла бы за паука.
     */
    fun named(text: String, enemy: String): Boolean {
        val head = Text.words(enemy).firstOrNull { w -> w.length >= 3 && !Regex("(ый|ий|ой|ая|яя|ое|ее|ся)$").containsMatchIn(w) } ?: return false
        val stem = Text.stem(head)
        return Text.stems(text).any { it == stem }
    }

    fun pick(list: List<String>, k: Int) = list[Math.floorMod(k, list.size)]
    fun cap(s: String) = s.replaceFirstChar { it.uppercase() }
}
