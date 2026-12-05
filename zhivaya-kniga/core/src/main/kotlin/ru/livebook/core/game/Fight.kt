package ru.livebook.core.game

import ru.livebook.core.model.Combat
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Text
import kotlin.random.Random

/**
 * Технический бой. Исход раунда решают кубики и обстоятельства, а не модель:
 * оружие и броня героя (из его вещей), свет в тёмном месте, раны, засада, свойства противника, точный удар на дубле.
 * Все вещи и места берутся из книги, поэтому и бой зависит от того, что герой в этой книге нашёл.
 * Промежуточные раунды описываются короткими фразами по правилам — без модели; модель пишет начало и конец боя.
 */
object Fight {
    data class Weapon(val name: String, val dmg: Int, val atk: Int, val ranged: Boolean = false, val silver: Boolean = false, val bare: Boolean = false)
    data class Mod(val label: String, val value: Int)

    /** Короткие слова сравниваются целиком (иначе «лук» совпал бы с «лукошком», «нож» — с «ножнами»). */
    private fun hasWord(name: String, keys: List<String>): Boolean = Text.words(name).any { w -> keys.any { k0 -> val k = Text.norm(k0); if (k.length <= 4) w == k else w.startsWith(k) } }

    private val HEAVY_W = listOf("меч", "мечом", "сабля", "сабл", "шпага", "шпаг", "топор", "топором", "секир", "булав", "молот", "копье", "копьё", "копья", "алебард", "палиц", "клинок", "клинка", "бердыш", "чекан", "тесак")
    private val LIGHT_W = listOf("нож", "ножик", "кинжал", "кистен", "дубин", "посох", "кастет", "стилет", "серп", "рогатин")
    private val RANGED_W = listOf("лук", "арбалет", "праща", "пращу", "самострел")
    private val ARMOR = listOf("кольчуг", "доспех", "латы", "латный", "панцир", "броня", "нагрудник", "кирас", "шлем")
    private val SHIELD = listOf("щит", "щита")
    private val LIGHT_SRC = listOf("фонар", "факел", "свеча", "свечи", "свечей", "свечу", "лампа", "лампу", "лампад", "лучин", "светильн", "огарок", "огарка")
    private val DARK = listOf("подземел", "погреб", "подвал", "пещер", "склеп", "усыпальн", "колодец", "колодц", "катакомб", "шахт", "туннел", "тоннел", "темниц", "грот", "лаз", "логов", "подземн", "крипт", "гробниц", "застенк", "трюм")

    private val F_HEAVY = listOf("голем", "дракон", "демон", "чудовищ", "медвед", "робот", "механизм", "огр", "тролл", "великан")
    private val F_POISON = listOf("змея", "змей", "паук", "скорпион", "крыса", "крыс")
    private val F_ARMORED = listOf("робот", "механизм", "солдат", "стражник", "наёмник", "наемник", "рыцар", "дракон", "латник")
    private val F_FAST = listOf("волк", "зверь", "пёс", "пес", "крыса", "крыс", "убийц", "вор", "гоблин", "рысь")
    private val F_UNDEAD = listOf("призрак", "скелет", "мертвец", "упыр", "нежит")
    private val F_MAGIC = listOf("колдун", "ведьм", "демон", "чародей", "маг")

    /** Свойства противника по его названию. */
    fun traits(enemy: String): Set<String> = buildSet {
        if (hasWord(enemy, F_HEAVY)) add("heavy"); if (hasWord(enemy, F_POISON)) add("poison"); if (hasWord(enemy, F_ARMORED)) add("armored")
        if (hasWord(enemy, F_FAST)) add("fast"); if (hasWord(enemy, F_UNDEAD)) add("undead"); if (hasWord(enemy, F_MAGIC)) add("magic")
    }

    private val TRAIT_LABEL = mapOf("heavy" to "тяжёлые удары", "poison" to "ядовит", "armored" to "в броне", "fast" to "быстрый", "undead" to "нежить: обычное оружие берёт плохо, серебро — хорошо", "magic" to "колдовство отнимает удачу")

    /** Лучшее оружие героя из его вещей. Без оружия — кулаки: это обычный уровень (урон 2, без поправки), оружие из книги даёт преимущество. */
    fun weapon(s: GameState): Weapon {
        val all = s.inventory.map { it.name }.mapNotNull { n ->
            val silver = Text.norm(n).contains("серебр")
            when {
                hasWord(n, HEAVY_W) -> Weapon(n, 3, 0, silver = silver)
                hasWord(n, LIGHT_W) -> Weapon(n, 2, 1, silver = silver)
                hasWord(n, RANGED_W) -> Weapon(n, 2, 0, ranged = true, silver = silver)
                else -> null
            }
        }
        return all.maxWithOrNull(compareBy<Weapon>({ it.dmg }, { it.atk }, { it.silver })) ?: Weapon("голые руки", 2, 0, bare = true)
    }

    fun armor(s: GameState): List<String> = s.inventory.map { it.name }.filter { hasWord(it, ARMOR) }.take(1) + s.inventory.map { it.name }.filter { hasWord(it, SHIELD) }.take(1)
    fun hasLight(s: GameState): Boolean = s.inventory.any { hasWord(it.name, LIGHT_SRC) }
    fun isDark(place: String): Boolean = hasWord(place, DARK)
    private fun wounded(s: GameState): Boolean = s.hero.hp <= s.hero.maxHp / 3

    /** Поправки к броску героя и противника в этом раунде. */
    fun heroMods(s: GameState, c: Combat): List<Mod> = buildList {
        val w = weapon(s)
        if (w.atk != 0) add(Mod("лёгкое оружие", w.atk))
        if (w.ranged && c.round == 0) add(Mod("первый выстрел", 2))
        if (isDark(s.location) && !hasLight(s)) add(Mod("темно, нет света", -2))
        if (wounded(s)) add(Mod("раны", -1))
    }

    fun foeMods(c: Combat): List<Mod> = buildList {
        if (c.ambush && c.round == 0) add(Mod("засада", 2))
        if ("fast" in traits(c.enemy) && c.round == 0) add(Mod("быстрый", 1))
    }

    /** Строка для листа героя и заметки о начале боя: что влияет на бой. */
    fun describe(s: GameState, c: Combat): String {
        val w = weapon(s); val t = traits(c.enemy); val arm = armor(s)
        val parts = ArrayList<String>()
        parts += "Оружие: ${w.name} (урон ${w.dmg}${if (w.silver) ", серебро" else ""}${if (w.ranged) ", первый выстрел +2" else ""}${if (w.atk > 0) ", +1 к удару" else ""})"
        if (arm.isNotEmpty()) parts += "Защита: ${arm.joinToString()} (−${arm.size} к урону по вам, но не меньше 1)"
        if (isDark(s.location)) parts += if (hasLight(s)) "Темно, но у вас есть свет" else "Темно, а света нет: −2 к удару"
        if (wounded(s)) parts += "Раны: −1 к удару"
        if (t.isNotEmpty()) parts += "Противник: " + t.mapNotNull { TRAIT_LABEL[it] }.joinToString("; ")
        return parts.joinToString(". ") + "."
    }

    class Round(val note: String, val dmgFoe: Int, val dmgHero: Int, val luckLoss: Int, val text: String)

    private fun sign(v: Int) = if (v >= 0) "+ $v" else "− ${-v}"
    private fun mods(m: List<Mod>) = m.joinToString("") { " ${sign(it.value)} (${it.label})" }

    /**
     * Один раунд. Броски: два кубика героя, два кубика противника, затем по надобности кубик яда и проверка удачи.
     * [luckTest] — проверка удачи (при ударе «испытав удачу»): возвращает (повезло, текст проверки).
     */
    fun round(s: GameState, skill: Int, c: Combat, rng: Random, luckTest: (() -> Pair<Boolean, String>)?): Round {
        val h1 = GamebookEngine.d6(rng); val h2 = GamebookEngine.d6(rng); val e1 = GamebookEngine.d6(rng); val e2 = GamebookEngine.d6(rng)
        val hm = heroMods(s, c); val fm = foeMods(c)
        val hero = h1 + h2 + skill + hm.sumOf { it.value }; val foe = e1 + e2 + c.skill + fm.sumOf { it.value }
        val name = c.enemy.replaceFirstChar { it.uppercase() }
        val note = StringBuilder("Раунд ${c.round + 1}. Вы: $h1 + $h2 + Ловкость $skill${mods(hm)} = $hero. $name: $e1 + $e2 + ${c.skill}${mods(fm)} = $foe. ")
        val w = weapon(s); val t = traits(c.enemy); val arm = armor(s)
        val extra = ArrayList<String>()   // пояснения к урону
        var dmgFoe = 0; var dmgHero = 0; var luckLoss = 0; var poisoned = false; var crit = false
        if (hero > foe) {
            dmgFoe = w.dmg
            if ("armored" in t) { dmgFoe -= 1; extra += "броня врага −1" }
            if ("undead" in t) { if (w.silver) { dmgFoe += 1; extra += "серебро +1" } else { dmgFoe -= 1; extra += "нежить −1" } }
            if (h1 == h2) { dmgFoe += 1; crit = true; extra += "точный удар +1" }
            dmgFoe = dmgFoe.coerceAtLeast(1)
        } else if (foe > hero) {
            dmgHero = if ("heavy" in t) 3 else 2
            if (e1 == e2) { dmgHero += 1; crit = true; extra += "сильный удар +1" }
            if (arm.isNotEmpty()) { dmgHero -= arm.size; extra += arm.joinToString() + " −" + arm.size }
            dmgHero = dmgHero.coerceAtLeast(1)
            if ("poison" in t) { val p = GamebookEngine.d6(rng); if (p <= 2) { dmgHero += 1; poisoned = true; extra += "яд +1" } }
            if ("magic" in t) { luckLoss = 1; extra += "чары: −1 к Удаче" }
        }
        var luckText = ""; var lucky: Boolean? = null
        if (luckTest != null && (dmgFoe > 0 || dmgHero > 0)) {
            val (ok, text) = luckTest(); lucky = ok; luckText = text
            if (dmgFoe > 0) dmgFoe = if (ok) dmgFoe + 2 else (dmgFoe - 1).coerceAtLeast(1)
            else dmgHero = if (ok) (dmgHero - 1).coerceAtLeast(1) else dmgHero + 1
            note.append("$luckText ")
        }
        val foeLeft = (c.stamina - dmgFoe).coerceAtLeast(0)
        val why = if (extra.isEmpty()) "" else " (${extra.joinToString(", ")})"
        note.append(when {
            dmgFoe > 0 -> "Ваш удар (${w.name}): −$dmgFoe к Силе врага$why, осталось $foeLeft."
            dmgHero > 0 -> "Вы ранены: −$dmgHero к Силе$why."
            else -> "Удары отбиты, никто не ранен."
        })
        if (luckLoss > 0) note.append(" Удача −$luckLoss.")
        val text = text(s, c, w, t, arm, dmgFoe, dmgHero, crit, poisoned, lucky, luckLoss, foeLeft, h1 + e1 + c.round)
        return Round(note.toString(), dmgFoe, dmgHero, luckLoss, text)
    }

    private fun pick(list: List<String>, k: Int) = list[Math.floorMod(k, list.size)]

    /** Текст раунда по правилам: два-три коротких предложения на «вы», без модели. Имена — в именительном падеже. */
    private fun text(s: GameState, c: Combat, w: Weapon, t: Set<String>, arm: List<String>, dmgFoe: Int, dmgHero: Int, crit: Boolean,
                     poisoned: Boolean, lucky: Boolean?, luckLoss: Int, foeLeft: Int, k: Int): String {
        val e = c.enemy; val E = e.replaceFirstChar { it.uppercase() }
        val wn = w.name; val W = wn.replaceFirstChar { it.uppercase() }
        val out = ArrayList<String>()
        if (c.round == 0 && c.ambush) out += "Нападение застаёт вас врасплох."
        if (isDark(s.location) && !hasLight(s)) out += pick(listOf("В темноте вы почти не видите, куда бьёте.", "Темнота мешает: противника выдают только шорох и дыхание."), k)
        out += when {
            dmgFoe > 0 -> when {
                w.ranged && c.round == 0 -> "Вы успеваете выстрелить первым — $wn не подводит."
                w.bare -> pick(listOf("Вы бьёте кулаком наотмашь и попадаете.", "Вы сбиваете противника тяжёлым толчком.", "Вы перехватываете удар и отвечаете своим — точно в цель."), k)
                w.dmg >= 3 -> pick(listOf("Вы делаете выпад — $wn находит цель.", "Вы бьёте с плеча, и $wn пробивает защиту противника.", "$W описывает дугу — вы достаёте противника."), k)
                else -> pick(listOf("Вы ныряете под удар и колете — $wn оставляет рану.", "Короткий взмах — и $wn достаёт противника.", "Вы бьёте быстро и коротко — $wn попадает."), k)
            }
            dmgHero > 0 -> if ("heavy" in t) pick(listOf("$E обрушивает на вас тяжёлый удар, вы едва держитесь на ногах.", "Удар такой силы, что у вас темнеет в глазах: $e не знает усталости."), k)
                else pick(listOf("$E прорывается сквозь вашу защиту, и вас обжигает боль.", "Вы не успеваете уклониться: $e ранит вас.", "$E достаёт вас — удар приходится в плечо."), k)
            else -> pick(listOf("Вы и $e кружите друг против друга, удары уходят в пустоту.", "Удар, ещё удар — $e отбивает ваш выпад, вы отбиваете ответный.", "Вы сходитесь вплотную и снова расходитесь, никто не ранен."), k)
        }
        if (crit && dmgFoe > 0) out += "Точный удар!"
        if (crit && dmgHero > 0) out += "Этот удар особенно силён."
        if (dmgFoe > 0 && "undead" in t) out += if (w.silver) "Серебро жжёт нежить." else "Обычное оружие плохо берёт эту нежить."
        if (dmgFoe > 0 && "armored" in t && !("undead" in t)) out += "Броня противника гасит часть удара."
        if (dmgHero > 0 && arm.isNotEmpty()) out += "${arm.first().replaceFirstChar { it.uppercase() }} принимает часть удара на себя."
        if (poisoned) out += "Яд жжёт рану."
        if (luckLoss > 0) out += "Чары противника лишают вас удачи."
        if (lucky == true) out += "Удача на вашей стороне." else if (lucky == false) out += "Удача отворачивается от вас."
        if (foeLeft in 1..3 && dmgFoe > 0) out += "$E шатается — ещё немного."
        else if (s.hero.hp - dmgHero in 1..4) out += "Силы на исходе."
        return out.joinToString(" ")
    }

    /** Бегство: проверка Ловкости (быстрого противника обогнать труднее). Удача — −1 к Силе, неудача — −3. */
    fun flee(skill: Int, c: Combat, rng: Random): Pair<Int, String> {
        val a = GamebookEngine.d6(rng); val b = GamebookEngine.d6(rng)
        val need = skill - (if ("fast" in traits(c.enemy)) 2 else 0)
        val ok = a + b <= need
        return (if (ok) 1 else 3) to "Проверка Ловкости: $a + $b = ${a + b} против $need — ${if (ok) "удалось оторваться: −1 к Силе" else "противник настигает: −3 к Силе"}."
    }

    /**
     * Первая фраза страницы конца боя — по правилам, чтобы исход был назван прямо, что бы ни написала модель дальше.
     * Фразы без согласования по роду: имя противника стоит в именительном падеже.
     */
    fun victoryLead(s: GameState, enemy: String, k: Int): String {
        val w = weapon(s); val e = enemy
        return pick(listOf(
            "Ваш последний удар достигает цели, и бой окончен: $e больше не поднимется.",
            if (w.bare) "Ещё один удар кулаком — и всё стихает: $e больше не встанет." else "Ещё один удар — ${w.name} не подводит, и всё стихает: $e больше не встанет.",
        ), k)
    }

    fun deathLead(enemy: String): String = "${enemy.replaceFirstChar { it.uppercase() }} наносит последний удар, и силы оставляют вас."
}
