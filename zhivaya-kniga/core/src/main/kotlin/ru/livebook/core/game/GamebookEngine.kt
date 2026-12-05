package ru.livebook.core.game

import ru.livebook.core.lore.BookRepository
import ru.livebook.core.model.Choice
import ru.livebook.core.model.Combat
import ru.livebook.core.model.Errand
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Gamebook
import ru.livebook.core.model.Item
import ru.livebook.core.model.Morph
import ru.livebook.core.model.Quest
import ru.livebook.core.model.Text
import kotlin.random.Random

/**
 * Книга-игра по загруженной книге: пронумерованные параграфы, выбор из вариантов, Ловкость, Сила и Удача, бои на кубиках.
 * Вся механика здесь детерминирована (кубики — через переданный генератор); модель только пишет текст параграфа.
 */
object GamebookEngine {
    /** Что произошло после выбора: новое состояние и то, что нужно рассказать в параграфе. */
    /** [rules] — текст страницы по правилам, без модели (промежуточный раунд боя); пусто — страницу пишет модель. */
    /** [rules] — вся страница по правилам (промежуточный раунд боя); [lead] — первая фраза страницы по правилам (исход боя), дальше пишет модель. */
    data class Outcome(val state: GameState, val action: String, val note: String, val beat: String, val important: List<String> = emptyList(), val rules: String = "", val lead: String = "")

    /** Противники, которых ищем в тексте книги: основа слова → (название, Ловкость, Сила). */
    private val THREATS = linkedMapOf(
        "голем" to Triple("глиняный голем", 9, 10), "дракон" to Triple("дракон", 10, 14), "демон" to Triple("демон", 10, 12), "чудовищ" to Triple("чудовище", 9, 10),
        "призрак" to Triple("призрак", 8, 6), "скелет" to Triple("скелет", 6, 6), "мертвец" to Triple("мертвец", 6, 7), "волк" to Triple("волк", 6, 6),
        "медвед" to Triple("медведь", 8, 10), "зме" to Triple("змея", 6, 5), "паук" to Triple("огромный паук", 7, 6), "крыс" to Triple("крыса", 5, 4),
        "разбойник" to Triple("разбойник", 7, 6), "бандит" to Triple("бандит", 7, 6), "пират" to Triple("пират", 7, 7), "наёмник" to Triple("наёмник", 8, 8), "наемник" to Triple("наёмник", 8, 8),
        "солдат" to Triple("солдат", 7, 8), "стражник" to Triple("стражник", 7, 8), "охранник" to Triple("охранник", 7, 7), "орк" to Triple("орк", 8, 8), "гоблин" to Triple("гоблин", 5, 5),
        "робот" to Triple("боевой робот", 8, 10), "твар" to Triple("неведомая тварь", 8, 8), "звер" to Triple("дикий зверь", 7, 8), "колдун" to Triple("колдун", 8, 7), "ведьм" to Triple("ведьма", 8, 6),
        "механизм" to Triple("взбесившийся механизм", 8, 8), "убийц" to Triple("наёмный убийца", 9, 7), "вор" to Triple("вор", 6, 5),
    )
    private val FALLBACK = listOf(Triple("бродяга с ножом", 6, 5), Triple("одичавший пёс", 6, 6), Triple("ночной грабитель", 7, 6))

    val PLACE_KINDS = setOf("place", "site", "lock")
    fun d6(rng: Random): Int = rng.nextInt(1, 7)
    private fun talkKey(name: String, s: GameState): String = "$name@${s.stage}"

    /** Создание персонажа по правилам жанра: Ловкость 1к6+6, Сила 2к6+12, Удача 1к6+6. */
    fun rollHero(state: GameState, rng: Random, length: Int = 1): GameState {
        val skill = d6(rng) + 6; val stamina = d6(rng) + d6(rng) + 12; val luck = d6(rng) + 6
        // В длинном приключении больше боёв в пути, поэтому с собой на припас больше.
        val gb = Gamebook(skill = skill, luck = luck, luckMax = luck, provisions = if (length >= 2) 3 else 2, visited = listOf(state.location), length = length.coerceIn(0, 2),
            dice = "Броски при создании героя: Ловкость $skill, Сила $stamina, Удача $luck.")
        return state.copy(hero = state.hero.copy(hp = stamina, maxHp = stamina), gamebook = gb)
    }

    /** Противники, встречающиеся в книге (по главам до текущей включительно). */
    fun threats(books: BookRepository, bookId: String, upToChapter: Int): List<Triple<String, Int, Int>> {
        val text = (0..upToChapter).flatMap { books.chapterChunks(bookId, it) }.joinToString(" ") { it.second }
        val stems = Text.stems(text).toSet()
        return THREATS.filter { (k, _) -> stems.any { it == k || (k.length >= 4 && it.startsWith(k)) } }.values.distinctBy { it.first }.toList()
    }

    private fun enemyFor(state: GameState, books: BookRepository, place: String): Triple<String, Int, Int>? {
        val gb = state.gamebook!!
        // Кто ждёт в каком месте, зависит только от места — так страницы квеста одинаковы для любого пути.
        val seed = Text.stemKey(place).sumOf { it.code }
        // В маленькой книге спокойна треть новых мест, в большой — две трети: иначе до финала не дойти.
        // В длинном приключении мест для обхода больше, поэтому и там спокойны две трети: иначе до финала не дожить.
        val many = books.entities(state.bookId).count { it.kind in PLACE_KINDS } > 8 || gb.length >= 2
        if (seed % 3 == 0 || many && seed % 3 == 2) return null
        val pool = threats(books, state.bookId, (books.indexedChapterCount(state.bookId) - 1).coerceAtLeast(0)).ifEmpty { FALLBACK }
        val e = pool[seed % pool.size]
        // Чем дальше по сюжету, тем противники крепче.
        return Triple(e.first, (e.second + state.stage / 3).coerceAtMost(10), e.third + state.stage / 2 + gb.kills / 3)
    }

    const val PRICE = 3

    /**
     * Поручение, которое может дать персонаж: передать весточку тому, кто сейчас в другом месте, или сходить туда, где герой ещё не был.
     * Зависит только от персонажа и положения дел, поэтому одинаково в любой партии.
     */
    fun errandFor(s: GameState, giver: String): Errand? {
        val gb = s.gamebook ?: return null
        val h = Text.stemKey(giver).sumOf { it.code }
        val here = Text.stemKey(s.location)
        val taken = gb.errands.map { it.target }.toSet()
        val addressees = s.characters.filter { it.alive && it.name != giver && it.lastSeen.isNotEmpty() && Text.stemKey(it.lastSeen) != here && it.name !in taken
            && s.knownLocations.any { p -> Text.stemKey(p) == Text.stemKey(it.lastSeen) } }.map { it.name }
        val places = s.knownLocations.filter { p -> Text.stemKey(p) != here && p !in taken && gb.visited.none { Text.stemKey(it) == Text.stemKey(p) } && s.lockedLocations.none { Text.stemKey(it) == Text.stemKey(p) } }
        return when {
            h % 2 == 0 && addressees.isNotEmpty() -> Errand(giver, "deliver", addressees[h % addressees.size])
            places.isNotEmpty() -> Errand(giver, "visit", places[h % places.size])
            addressees.isNotEmpty() -> Errand(giver, "deliver", addressees[h % addressees.size])
            else -> null
        }
    }

    // Имена здесь не склоняются, поэтому фразы построены так, чтобы имя стояло в именительном падеже.
    fun errandTitle(e: Errand): String = if (e.kind == "deliver") "Поручение: отнести весточку (просит ${e.giver}, адресат — ${e.target})" else "Поручение: побывать в месте «${e.target}» и вернуться с рассказом (просит ${e.giver})"

    /** Награда за поручение: у каждого персонажа своя. */
    private val REWARDS = listOf("gold", "food", "luck")

    /** Варианты выбора для текущего положения. */
    fun choices(s: GameState): List<Choice> {
        val gb = s.gamebook ?: return emptyList()
        if (gb.dead || gb.won) return emptyList()
        gb.combat?.let { c ->
            return listOfNotNull(Choice("strike", "Нанести удар", "strike"), if (gb.luck > 0) Choice("luck", "Ударить, испытав удачу", "luckstrike") else null,
                if (c.round >= 1) Choice("flee", "Бежать (проверка Ловкости: −1 или −3 к Силе)", "flee") else null)
        }
        val out = ArrayList<Choice>()
        val near = s.nearbyNpcs()
        // Каждый персонаж знает одну новость на каждом этапе сюжета: чтобы узнать больше, надо идти дальше.
        near.take(2).forEach { npc -> out += Choice("talk:${npc.id}", (if (talkKey(npc.name, s) in gb.talked) "Просто поговорить: " + npc.name else "Расспросить " + Morph.accusative(npc.name, true)), "talk", npc.name) }
        // Поручения: вернуться с рассказом, передать весточку, предложить помощь (не больше двух дел сразу и одно предложение за раз).
        near.forEach { npc ->
            if (gb.errands.any { it.giver == npc.name && it.status == "done" }) out += Choice("report:${npc.id}", "Рассказать о сделанном: ${npc.name}", "report", npc.name)
            if (gb.errands.any { it.kind == "deliver" && it.target == npc.name && it.status == "active" }) out += Choice("deliver:${npc.id}", "Передать весточку: ${npc.name}", "deliver", npc.name)
        }
        if (gb.length >= 1 && gb.errands.count { it.status != "rewarded" } < 2)
            near.take(2).firstOrNull { npc -> gb.talked.any { it.startsWith(npc.name + "@") } && gb.errands.none { it.giver == npc.name } && errandFor(s, npc.name) != null }
                ?.let { npc -> out += Choice("errand:${npc.id}", "Предложить помощь: ${npc.name}", "errand", npc.name) }
        if (Text.stemKey(s.location) !in gb.searched.map { Text.stemKey(it) }) out += Choice("search", "Обыскать это место (проверка удачи)", "search")
        // Места, куда зовут поручения (цель, адресат весточки, тот, кто ждёт рассказа), стоят в списке первыми.
        val wanted = gb.errands.filter { it.status != "rewarded" }.mapNotNull { e ->
            when { e.status == "done" -> s.findNpc(e.giver)?.lastSeen; e.kind == "visit" -> e.target; else -> s.findNpc(e.target)?.lastSeen } }.map { Text.stemKey(it) }.toSet()
        val places = s.knownLocations.filter { Text.stemKey(it) != Text.stemKey(s.location) }.sortedBy { if (Text.stemKey(it) in wanted) 0 else 1 }
        val fresh = places.filter { p -> gb.visited.none { Text.stemKey(it) == Text.stemKey(p) } }
        val seen = places - fresh.toSet()
        (fresh.take(2) + seen.take(if (fresh.size >= 2) 1 else 2)).take(3).forEach { p ->
            val locked = s.lockedLocations.any { Text.stemKey(it) == Text.stemKey(p) }
            val key = s.inventory.any { Text.mentions(it.name, "ключ") || Text.mentions(it.name, "отмычка") }
            out += Choice("go:" + Text.slug(p), when { locked && key -> "Открыть ключом и войти: $p"; locked -> "Попробовать войти: $p (заперто)"; else -> "Отправиться: $p" }, "go", p)
        }
        if (gb.provisions > 0 && s.hero.hp <= s.hero.maxHp - 3) out += Choice("eat", "Съесть припасы (+4 к Силе, осталось ${gb.provisions})", "eat")
        // Монеты наконец на что-то годятся: у тех, кто рядом, можно купить еды в дорогу.
        if (gb.length >= 1 && near.isNotEmpty() && s.hero.gold >= PRICE && gb.provisions < 3) out += Choice("buy", "Купить припасы за $PRICE монеты: ${near.first().name}", "buy", near.first().name)
        val freshTalk = near.take(2).any { talkKey(it.name, s) !in gb.talked }
        if (!freshTalk && out.none { it.kind == "search" }) out += Choice("wait", "Затаиться и понаблюдать", "wait")
        return out
    }

    private fun testLuck(gb: Gamebook, rng: Random): Triple<Boolean, String, Gamebook> {
        val a = d6(rng); val b = d6(rng)
        val ok = a + b <= gb.luck
        return Triple(ok, "Проверка удачи: $a + $b = ${a + b} против Удачи ${gb.luck} — ${if (ok) "повезло" else "не повезло"}. Удача уменьшается на 1.", gb.copy(luck = (gb.luck - 1).coerceAtLeast(0)))
    }

    fun apply(state: GameState, choiceId: String, rng: Random, books: BookRepository, director: (GameState, String) -> StoryDirector.Beat): Outcome {
        val gb0 = state.gamebook ?: throw IllegalStateException("это не книга-игра")
        val choice = if (choiceId == "start") Choice("start", "", "start") else choices(state).firstOrNull { it.id == choiceId } ?: throw IllegalArgumentException("такого выбора сейчас нет")
        var s = state.copy(timeTick = state.timeTick + 1)
        var gb = gb0.copy(para = gb0.para + 1, dice = "")
        var action = ""; var note = ""; var beat = ""; var rules = ""; var lead = ""
        val important = ArrayList<String>()
        fun hurt(n: Int) { s = s.copy(hero = s.hero.copy(hp = (s.hero.hp - n).coerceAtLeast(0))) }
        fun journal(t: String) { s = s.copy(journal = (s.journal + "§${gb.para}: $t").takeLast(200), storyFacts = (s.storyFacts + t).takeLast(40)) }

        when (choice.kind) {
            "start" -> { action = "оглядеться и вспомнить, что привело вас сюда"; note = gb0.dice; gb = gb.copy(dice = gb0.dice) }
            "talk" -> {
                val npc = s.findNpc(choice.target)!!
                action = "расспросить ${Morph.accusative(npc.name, true)} о том, что здесь происходит"
                // Разговор двигает сюжет: на каждом этапе собеседник даёт одну зацепку из книги.
                val key = talkKey(npc.name, s)
                // Персонаж знает свою главу и следующую. О дальнейшем он заговорит, только когда все открытые места уже пройдены.
                val home = books.entities(s.bookId, "person").firstOrNull { it.name == npc.name }?.firstChapter ?: 0
                val explored = s.knownLocations.all { p -> s.lockedLocations.any { Text.stemKey(it) == Text.stemKey(p) } || gb.visited.any { Text.stemKey(it) == Text.stemKey(p) } }
                if (key !in gb.talked && home < s.stage - 1 && !explored) {
                    gb = gb.copy(talked = (gb.talked + key).takeLast(120))
                    important += "${npc.name} не знает, что случилось дальше: новые сведения придётся искать в других местах."
                } else if (key !in gb.talked) {
                    gb = gb.copy(talked = (gb.talked + key).takeLast(120))
                    s = s.copy(characters = s.characters.map { if (it.id == npc.id) it.copy(relation = (it.relation + 1).coerceAtMost(10)) else it })
                    val b = director(s, "talk:${npc.name}"); s = b.state.copy(gamebook = s.gamebook); beat = b.text
                    if (beat.isNotEmpty()) journal("${npc.name} рассказывает важное")
                } else important += "${npc.name} уже рассказал всё, что знал; сейчас он лишь коротко отвечает."
            }
            "search" -> {
                action = "тщательно обыскать это место"
                gb = gb.copy(searched = gb.searched + s.location)
                // Важная вещь из книги находится всегда — иначе неудачный бросок завёл бы сюжет в тупик. Удача решает остальное.
                val lore = books.search(s.bookId, s.location, 3).joinToString(" ") { it.text }
                val loreStems = Text.stems(lore).toSet()
                val item = books.entities(s.bookId, "item").map { it.name }
                    .filter { ' ' in it && !Text.mentions(it, "монета") && !Text.mentions(it, "печать") && Text.stems(it).all { st -> st in loreStems } && s.findItem(it) == null }
                    .sortedBy { if (Text.mentions(it, "ключ") || Text.mentions(it, "отмычка")) 0 else 1 }.firstOrNull()
                if (item != null) { s = s.copy(inventory = s.inventory + Item(Text.slug(item), item)); note = "Найдено: $item. "; important += "Вы находите здесь: $item."; journal("найдено: $item") }
                val (ok, text, g2) = testLuck(gb, rng); gb = g2; note += text
                if (ok) { val g = d6(rng); s = s.copy(hero = s.hero.copy(gold = s.hero.gold + g)); note += " Заодно найдено монет: $g."; important += "Заодно вы находите несколько монет." }
                else { hurt(2); note += " Ловушка: −2 к Силе."; important += "При обыске вы попадаете в ловушку и ранены." }
            }
            "go" -> {
                val target = choice.target
                val locked = s.lockedLocations.firstOrNull { Text.stemKey(it) == Text.stemKey(target) }
                val key = s.inventory.firstOrNull { Text.mentions(it.name, "ключ") || Text.mentions(it.name, "отмычка") }
                if (locked != null && key == null) {
                    action = "попытаться войти в место: $target"; note = "Заперто. Нужен ключ."; important += "Путь в место «$target» заперт, без ключа вы войти не можете и остаётесь снаружи."
                } else {
                    if (locked != null) { s = s.copy(lockedLocations = s.lockedLocations - locked); note = "«${key!!.name}» подходит к замку. "; important += "Вы отпираете путь предметом «${key.name}» и входите." }
                    val from = s.location
                    val first = gb.visited.none { Text.stemKey(it) == Text.stemKey(target) }
                    s = s.copy(location = target); gb = gb.copy(visited = (gb.visited + target).distinct())
                    action = "отправиться в место: $target"
                    // Поручение «побывать в месте» выполнено, как только герой туда пришёл.
                    gb.errands.firstOrNull { it.kind == "visit" && it.status == "active" && Text.stemKey(it.target) == Text.stemKey(target) }?.let { e ->
                        gb = gb.copy(errands = gb.errands.map { if (it === e) it.copy(status = "done") else it })
                        important += "Вы побывали там, куда вас посылал персонаж по имени ${e.giver}: теперь можно вернуться с рассказом."
                    }
                    val enemy = if (first) enemyFor(s.copy(gamebook = gb), books, target) else null
                    val road = if (!first && locked == null) roadEvent(s.copy(gamebook = gb), books, from, target, rng) else null
                    if (road != null) {
                        gb = road.gb; s = road.state.copy(gamebook = s.gamebook); note += road.note; important += road.important
                        if (road.director) { val b = director(s.copy(gamebook = gb), "road:${Text.stemKey(from)}>${Text.stemKey(target)}"); s = b.state.copy(gamebook = s.gamebook); beat = b.text }
                        if (road.hurt > 0) hurt(road.hurt)
                    } else if (enemy != null) {
                        val c = Combat(enemy.first, enemy.second, enemy.third, 0, from)
                        gb = gb.copy(combat = c)
                        note += "Враг: ${enemy.first} (Ловкость ${enemy.second}, Сила ${enemy.third}). Бой! " + Fight.describe(s, c)
                        important += "Здесь на вас нападает ${enemy.first}. Начинается бой, он ещё не окончен."
                    } else {
                        journal("новое место: $target")
                        // Новое место само рассказывает часть истории.
                        if (first) { val b = director(s.copy(gamebook = gb), "place:$target"); s = b.state.copy(gamebook = s.gamebook); beat = b.text }
                    }
                }
            }
            "strike", "luckstrike" -> {
                val c = gb.combat!!
                // Исход раунда — кубики и обстоятельства (оружие, броня, свет, раны, свойства противника); см. Fight.
                val luck: (() -> Pair<Boolean, String>)? = if (choice.kind == "luckstrike") ({ val (ok, text, g2) = testLuck(gb, rng); gb = g2; ok to text }) else null
                val r = Fight.round(s.copy(gamebook = gb), gb.skill, c, rng, luck)
                note = r.note
                hurt(r.dmgHero)
                if (r.luckLoss > 0) gb = gb.copy(luck = (gb.luck - r.luckLoss).coerceAtLeast(0))
                val foeLeft = c.stamina - r.dmgFoe
                action = "сражаться, противник — ${c.enemy}"
                when {
                    foeLeft <= 0 -> {
                        val g = d6(rng) / 2 + 1
                        s = s.copy(hero = s.hero.copy(gold = s.hero.gold + g)); gb = gb.copy(combat = null, kills = gb.kills + 1)
                        note += " Победа! Добыча: монет $g."; important += "Вы побеждаете: ${c.enemy} повержен."; journal("побеждён ${c.enemy}")
                        lead = Fight.victoryLead(s, c.enemy, c.round + c.stamina)
                    }
                    else -> {
                        gb = gb.copy(combat = c.copy(stamina = foeLeft, round = c.round + 1))
                        important += if (r.dmgFoe > 0) "В этом раунде вы раните противника (${c.enemy}), бой продолжается." else if (r.dmgHero > 0) "В этом раунде ${c.enemy} ранит вас, бой продолжается." else "Противники обмениваются ударами без результата, бой продолжается."
                        // Промежуточный раунд описывается по правилам, без модели: это быстро, а исход всё равно решили кубики.
                        rules = r.text
                    }
                }
            }
            "flee" -> {
                val c = gb.combat!!
                val (d, text) = Fight.flee(gb.skill, c, rng)
                hurt(d); note = "Вы бежите с поля боя. $text"
                action = "вырваться из боя и бежать"
                s = s.copy(location = c.cameFrom.ifEmpty { s.location }); gb = gb.copy(combat = null)
                important += "Вы спасаетесь бегством, ${c.enemy} остаётся позади."
            }
            "errand" -> {
                val npc = s.findNpc(choice.target)!!
                val e = errandFor(s, npc.name)!!
                action = "предложить помощь: ${npc.name}"
                gb = gb.copy(errands = gb.errands + e)
                s = s.copy(quests = s.quests + Quest("errand:${npc.id}", errandTitle(e)))
                important += if (e.kind == "deliver") "${npc.name} просит вас отнести весточку туда, где сейчас ${e.target}: в место «${s.findNpc(e.target)?.lastSeen ?: ""}». Вы обещаете помочь."
                    else "${npc.name} просит вас побывать в месте «${e.target}» и вернуться с рассказом. Вы обещаете помочь."
                note = "Новое поручение."; journal(errandTitle(e).removePrefix("Поручение: "))
            }
            "deliver" -> {
                val npc = s.findNpc(choice.target)!!
                val e = gb.errands.first { it.kind == "deliver" && it.target == npc.name && it.status == "active" }
                action = "передать весточку: ${npc.name}"
                gb = gb.copy(errands = gb.errands.map { if (it === e) it.copy(status = "done") else it })
                s = s.copy(characters = s.characters.map { if (it.id == npc.id) it.copy(relation = (it.relation + 1).coerceAtMost(10)) else it })
                important += "Вы передаёте весточку, с которой вас послал персонаж по имени ${e.giver}. ${npc.name} благодарит вас. Теперь можно вернуться с ответом."
                // Благодарный адресат делится тем, что знает: история движется.
                val b = director(s.copy(gamebook = gb), "deliver:${npc.name}"); s = b.state.copy(gamebook = s.gamebook); beat = b.text
                note = "Весточка передана."; journal("весточка передана: ${npc.name}")
            }
            "report" -> {
                val npc = s.findNpc(choice.target)!!
                val e = gb.errands.first { it.giver == npc.name && it.status == "done" }
                action = "рассказать о сделанном: ${npc.name}"
                gb = gb.copy(errands = gb.errands.map { if (it === e) it.copy(status = "rewarded") else it })
                s = s.copy(quests = s.quests.map { if (it.id == "errand:${npc.id}") it.copy(status = "done") else it },
                    characters = s.characters.map { if (it.id == npc.id) it.copy(relation = (it.relation + 2).coerceAtMost(10)) else it })
                val what = if (e.kind == "deliver") "весточка передана, адресат — ${e.target}" else "вы побывали в месте «${e.target}»"
                when (REWARDS[Text.stemKey(npc.name).sumOf { it.code } % REWARDS.size]) {
                    "gold" -> { val g = d6(rng) + 2; s = s.copy(hero = s.hero.copy(gold = s.hero.gold + g)); note = "Награда: монет $g."; important += "Вы возвращаетесь с рассказом: $what. В благодарность ${npc.name} даёт вам несколько монет." }
                    "food" -> { gb = gb.copy(provisions = gb.provisions + 2); note = "Награда: +2 припаса."; important += "Вы возвращаетесь с рассказом: $what. В благодарность ${npc.name} собирает вам еды в дорогу." }
                    else -> { val mx = gb.luckMax + 1; gb = gb.copy(luckMax = mx, luck = (gb.luck + 2).coerceAtMost(mx)); note = "Награда: оберег, +2 к Удаче (наибольшая Удача +1)."; important += "Вы возвращаетесь с рассказом: $what. ${npc.name} даёт вам на счастье оберег, и вы чувствуете, что удача снова с вами." }
                }
                journal("поручение выполнено: ${npc.name}")
            }
            "buy" -> {
                val npc = s.findNpc(choice.target)!!
                action = "купить припасы: ${npc.name}"
                s = s.copy(hero = s.hero.copy(gold = s.hero.gold - PRICE)); gb = gb.copy(provisions = gb.provisions + 1)
                important += "${npc.name} продаёт вам еды в дорогу за $PRICE монеты."
                note = "Куплено: 1 припас за $PRICE монеты."
            }
            "eat" -> { gb = gb.copy(provisions = gb.provisions - 1); s = s.copy(hero = s.hero.copy(hp = (s.hero.hp + 4).coerceAtMost(s.hero.maxHp))); action = "сделать привал и поесть"; note = "Привал: +4 к Силе. Припасов осталось: ${gb.provisions}." }
            else -> { action = "затаиться и понаблюдать"; val b = director(s, "wait:${s.location}"); s = b.state.copy(gamebook = s.gamebook); beat = b.text }
        }

        if (s.hero.hp <= 0) {
            lead = gb.combat?.let { Fight.deathLead(it.enemy) }.orEmpty()
            gb = gb.copy(dead = true, combat = null); note += " Сила упала до нуля."; rules = ""
            important.clear(); important += "Вы погибаете. Это конец пути — опиши гибель коротко и без натурализма."
            journal("герой погиб")
        } else if (gb.combat == null && isFinale(s.copy(gamebook = gb), books)) {
            gb = gb.copy(won = true)
            val goal = s.quests.firstOrNull { !it.id.startsWith("errand:") }?.title ?: "разгадать тайну этих мест"
            important += "Это финал: вы достигаете цели («$goal»). Опиши развязку."
            s = s.copy(quests = s.quests.map { if (it.id.startsWith("errand:")) it else it.copy(status = "done") }); journal("цель достигнута")
        }
        gb = gb.copy(dice = note)
        // Сюжет продвинулся — на карте появляются места из новых глав книги.
        val open = books.entities(s.bookId).filter { it.kind in PLACE_KINDS && it.firstChapter <= s.stage }.map { it.name }
        s = s.copy(knownLocations = (s.knownLocations + open).distinctBy { Text.stemKey(it) }.take(40))
        s = s.copy(gamebook = gb)
        s = s.copy(gamebook = gb.copy(choices = choices(s)))
        return Outcome(s, action, note.trim(), beat, important, rules, lead)
    }

    /** Сколько разных зацепок главы нужно найти, чтобы сюжет пошёл дальше (и к финалу — в последней главе). */
    fun cluesPerChapter(length: Int, chunks: Int): Int = when (length) { 0 -> 1; 1 -> if (chunks <= 2) 1 else 2; else -> minOf(chunks, 3) }.coerceAtLeast(1)

    /** Финал: сюжет дошёл до последней главы книги, её зацепки найдены, мир пройден. */
    fun isFinale(s: GameState, books: BookRepository): Boolean = s.gamebook != null && finaleNeeds(s, books).isEmpty()

    /**
     * Чего ещё не хватает до финала — простыми словами (пусто — финал). Показывается игроку в списке целей,
     * чтобы условия не были тайной: пройти главы книги, побывать в нескольких местах, открыть запертое,
     * в обычном и длинном приключении — выполнить поручение (если кто-то может его дать), в длинном — довести до конца все взятые.
     */
    fun finaleNeeds(s: GameState, books: BookRepository): List<String> {
        val gb = s.gamebook ?: return emptyList()
        val out = ArrayList<String>()
        val chapters = books.indexedChapterCount(s.bookId)
        if (chapters == 0) return listOf("книга ещё не разобрана")
        val last = books.chapterChunks(s.bookId, chapters - 1).map { it.first }
        if (s.stage < chapters - 1) out += "дойти по сюжету до последней главы (сейчас глава ${s.stage + 1} из $chapters): расспрашивайте, ищите, открывайте новые места"
        else if (last.count { it in s.usedClues } < cluesPerChapter(gb.length, last.size)) out += "узнать, чем кончается история: расспросы, новые места и наблюдение дают новые сведения"
        val places = minOf(when (gb.length) { 0 -> 3; 1 -> 4; else -> 8 }, s.knownLocations.size)
        if (gb.visited.size < places) out += "побывать ещё в местах: ${places - gb.visited.size}"
        if (s.lockedLocations.isNotEmpty()) out += "открыть запертое: ${s.lockedLocations.joinToString()}"
        // Поручение требуется, только если его вообще можно получить: тогда финал не закроется навсегда.
        val rewarded = gb.errands.count { it.status == "rewarded" }
        val open = gb.errands.count { it.status != "rewarded" }
        val available = s.characters.count { npc -> npc.alive && npc.lastSeen.isNotEmpty() && gb.errands.none { it.giver == npc.name } && errandFor(s, npc.name) != null }
        if (gb.length >= 1 && rewarded == 0 && open + available > 0) out += if (open > 0) "выполнить взятое поручение" else "выполнить чьё-нибудь поручение (предложите помощь тому, кого расспросили)"
        else if (gb.length >= 2 && open > 0) out += "довести до конца взятые поручения: $open"
        return out
    }

    /** Событие в пути (только при возвращении в уже знакомое место). */
    private class Road(val state: GameState, val gb: Gamebook, val note: String, val important: List<String>, val director: Boolean = false, val hurt: Int = 0)

    private fun roadEvent(s: GameState, books: BookRepository, from: String, to: String, rng: Random): Road? {
        val gb = s.gamebook!!
        // Короткое приключение — без событий; обычное — примерно каждый третий переход; длинное — каждый второй.
        val chance = when (gb.length) { 0 -> return null; 1 -> 3; else -> 2 }
        if (Text.stemKey(from) == Text.stemKey(to) || d6(rng) > 6 / chance) return null
        return when (d6(rng)) {
            1 -> {
                val pool = threats(books, s.bookId, s.stage).ifEmpty { FALLBACK }
                val e = pool[(Text.stemKey(to).sumOf { it.code } + gb.para) % pool.size]
                val foe = Triple(e.first, (e.second - 1).coerceAtLeast(4), (e.third - 2).coerceAtLeast(4) + s.stage / 2)
                val c = Combat(foe.first, foe.second, foe.third, 0, from, ambush = true)
                Road(s, gb.copy(combat = c), "В пути: засада! Враг: ${foe.first} (Ловкость ${foe.second}, Сила ${foe.third}). Бой! " + Fight.describe(s.copy(location = to), c),
                    listOf("По дороге из места «$from» на вас из засады нападает ${foe.first}. Начинается бой, он ещё не окончен."))
            }
            2 -> Road(s, gb, "В пути: встреча.", listOf("По дороге вы встречаете путника, и он делится новостью."), director = true)
            3 -> Road(s, gb.copy(provisions = gb.provisions + 1), "В пути: находка, +1 припас.", listOf("У дороги вы находите брошенную котомку с едой: теперь у вас на один припас больше."))
            4 -> { val g = d6(rng); Road(s.copy(hero = s.hero.copy(gold = s.hero.gold + g)), gb, "В пути: найдено монет $g.", listOf("В придорожной траве вы замечаете обронённый кем-то кошель с монетами.")) }
            5 -> {
                val (ok, text, g2) = testLuck(gb, rng)
                if (ok) Road(s, g2, "В пути: трудная дорога. $text", listOf("Дорога выдаётся трудной и опасной, но вам везёт: вы проходите её без вреда."))
                else Road(s, g2, "В пути: трудная дорога. $text −2 к Силе.", listOf("Дорога выдаётся трудной: вы срываетесь на крутом склоне и ранитесь."), hurt = 2)
            }
            else -> Road(s, gb.copy(luck = (gb.luck + 1).coerceAtMost(gb.luckMax)), "В пути: ночлег у костра, +1 к Удаче.", listOf("Вы ночуете у костра под открытым небом и набираетесь сил. Удача снова на вашей стороне."))
        }
    }
}
