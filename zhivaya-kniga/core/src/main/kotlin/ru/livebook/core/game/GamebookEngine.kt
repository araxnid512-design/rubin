package ru.livebook.core.game

import ru.livebook.core.game.Checks.Mod
import ru.livebook.core.game.Checks.cap
import ru.livebook.core.game.Checks.pick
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
 * Книга-игра по загруженной книге: пронумерованные параграфы и выбор из вариантов. Характеристик у героя нет:
 * что он может сделать, решают сюжет и найденные вещи, а исход — бросок двух кубиков и обстоятельства (см. [Checks]).
 * Вся механика здесь детерминирована (кубики — через переданный генератор); модель только пишет текст параграфа.
 */
object GamebookEngine {
    /**
     * Что произошло после выбора: новое состояние и то, что нужно рассказать в параграфе.
     * [rules] — вся страница по правилам (опасность ещё не позади, исход решил бросок); пусто — страницу пишет модель.
     * [lead] — первая фраза страницы по правилам (чем кончилась опасность), дальше пишет модель.
     * [fight] — страница о том, что было сразу после стычки.
     * [tail] — последняя фраза страницы по правилам: появилась опасность. Модель её иногда пропускает, а игрок должен знать, перед чем стоит.
     */
    data class Outcome(val state: GameState, val action: String, val note: String, val beat: String, val important: List<String> = emptyList(),
                       val rules: String = "", val lead: String = "", val fight: Boolean = false, val tail: String = "")

    /** Противники, которых ищем в тексте книги: основа слова → название. */
    private val THREATS = linkedMapOf(
        "голем" to "глиняный голем", "дракон" to "дракон", "демон" to "демон", "чудовищ" to "чудовище", "призрак" to "призрак", "скелет" to "скелет",
        "мертвец" to "мертвец", "волк" to "волк", "медвед" to "медведь", "зме" to "змея", "паук" to "огромный паук", "крыс" to "крыса",
        "разбойник" to "разбойник", "бандит" to "бандит", "пират" to "пират", "наёмник" to "наёмник", "наемник" to "наёмник", "солдат" to "солдат",
        "стражник" to "стражник", "охранник" to "охранник", "орк" to "орк", "гоблин" to "гоблин", "робот" to "боевой робот", "твар" to "неведомая тварь",
        "звер" to "дикий зверь", "колдун" to "колдун", "ведьм" to "ведьма", "механизм" to "взбесившийся механизм", "убийц" to "наёмный убийца", "вор" to "вор",
    )
    private val FALLBACK = listOf("бродяга с ножом", "одичавший пёс", "ночной грабитель")

    val PLACE_KINDS = setOf("place", "site", "lock")
    fun d6(rng: Random): Int = rng.nextInt(1, 7)
    private fun talkKey(name: String, s: GameState): String = "$name@${s.stage}"
    private fun same(a: String, b: String) = Text.stemKey(a) == Text.stemKey(b)
    private fun triedKey(way: String, place: String, s: GameState) = "$way@${Text.stemKey(place)}@${s.stage}"
    private fun restKey(s: GameState) = "${Text.stemKey(s.location)}@${s.stage}"

    /** Новый герой: никаких характеристик, только длина приключения и правило броска (оно показывается игроку на первой странице). */
    @Suppress("UNUSED_PARAMETER")
    fun rollHero(state: GameState, rng: Random, length: Int = 1): GameState =
        state.copy(gamebook = Gamebook(visited = listOf(state.location), length = length.coerceIn(0, 2), dice = Checks.RULES))

    /** Противники, встречающиеся в книге (по главам до текущей включительно). */
    fun threats(books: BookRepository, bookId: String, upToChapter: Int): List<String> {
        val stems = bookStems(books, bookId, upToChapter)
        return THREATS.filter { (k, _) -> stems.any { it == k || (k.length >= 4 && it.startsWith(k)) } }.values.distinct().toList()
    }

    private fun bookStems(books: BookRepository, bookId: String, upToChapter: Int): Set<String> =
        Text.stems((0..upToChapter).flatMap { books.chapterChunks(bookId, it) }.joinToString(" ") { it.second }).toSet()

    private fun enemyFor(state: GameState, books: BookRepository, place: String): String? {
        val gb = state.gamebook!!
        // Кто ждёт в каком месте, зависит только от места — так страницы квеста одинаковы для любого пути.
        val seed = Text.stemKey(place).sumOf { it.code }
        // В маленькой книге спокойна треть новых мест, в большой и в длинном приключении — две трети: иначе до финала не дойти.
        val many = books.entities(state.bookId).count { it.kind in PLACE_KINDS } > 8 || gb.length >= 2
        if (seed % 3 == 0 || many && seed % 3 == 2) return null
        val pool = threats(books, state.bookId, (books.indexedChapterCount(state.bookId) - 1).coerceAtLeast(0)).ifEmpty { FALLBACK }
        return pool[seed % pool.size]
    }

    /** Кто нападает из засады (в пути, на шум, на привале). */
    private fun ambusher(s: GameState, books: BookRepository, salt: String): String {
        val pool = threats(books, s.bookId, s.stage).ifEmpty { FALLBACK }
        return pool[(Text.stemKey(salt).sumOf { it.code } + (s.gamebook?.para ?: 0)) % pool.size]
    }

    /** Оружие из книги приходит с боезапасом: пистолет без патронов — просто железо. */
    private fun armed(s: GameState, books: BookRepository): GameState {
        if (Checks.firearm(s) == null && Checks.bow(s) == null) return s
        val add = Checks.ammoFor(s, bookStems(books, s.bookId, (books.indexedChapterCount(s.bookId) - 1).coerceAtLeast(0)))
        return if (add.isEmpty()) s else s.copy(inventory = s.inventory + add)
    }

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
            && s.knownLocations.any { p -> same(p, it.lastSeen) } }.map { it.name }
        val places = s.knownLocations.filter { p -> Text.stemKey(p) != here && p !in taken && gb.visited.none { same(it, p) } && s.lockedLocations.none { same(it, p) } }
        return when {
            h % 2 == 0 && addressees.isNotEmpty() -> Errand(giver, "deliver", addressees[h % addressees.size])
            places.isNotEmpty() -> Errand(giver, "visit", places[h % places.size])
            addressees.isNotEmpty() -> Errand(giver, "deliver", addressees[h % addressees.size])
            else -> null
        }
    }

    // Имена здесь не склоняются, поэтому фразы построены так, чтобы имя стояло в именительном падеже.
    fun errandTitle(e: Errand): String = if (e.kind == "deliver") "Поручение: отнести весточку (просит ${e.giver}, адресат — ${e.target})" else "Поручение: побывать в месте «${e.target}» и вернуться с рассказом (просит ${e.giver})"

    /** Награда за поручение: у каждого персонажа своя — монеты, помощь с ранами или новости. */
    private val REWARDS = listOf("gold", "heal", "news")

    /** Старое сохранение: у противника была Ловкость — теперь он просто крепкий. */
    private fun migrate(c: Combat): Combat = if (c.skill > 0) c.copy(skill = 0, stamina = 2) else c

    /** Варианты выбора для текущего положения. */
    fun choices(s: GameState): List<Choice> {
        val gb = s.gamebook ?: return emptyList()
        if (gb.dead || gb.won) return emptyList()
        gb.combat?.let { return threatChoices(s, migrate(it)) }
        if (gb.obstacle.isNotEmpty()) return obstacleChoices(s, gb)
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
        if (Text.stemKey(s.location) !in gb.searched.map { Text.stemKey(it) }) out += Choice("search", "Обыскать это место", "search")
        // Места, куда зовут поручения (цель, адресат весточки, тот, кто ждёт рассказа), стоят в списке первыми.
        val wanted = gb.errands.filter { it.status != "rewarded" }.mapNotNull { e ->
            when { e.status == "done" -> s.findNpc(e.giver)?.lastSeen; e.kind == "visit" -> e.target; else -> s.findNpc(e.target)?.lastSeen } }.map { Text.stemKey(it) }.toSet()
        val places = s.knownLocations.filter { !same(it, s.location) }.sortedBy { if (Text.stemKey(it) in wanted) 0 else 1 }
        val fresh = places.filter { p -> gb.visited.none { same(it, p) } }
        val seen = places - fresh.toSet()
        val key = s.inventory.any { Checks.isKey(it.name) }
        (fresh.take(2) + seen.take(if (fresh.size >= 2) 1 else 2)).take(3).forEach { p ->
            val locked = s.lockedLocations.any { same(it, p) }
            out += Choice("go:" + Text.slug(p), when { locked && key -> "Открыть ключом и войти: $p"; locked -> "Попробовать пробраться: $p (заперто)"; else -> "Отправиться: $p" }, "go", p)
        }
        if (gb.wounds > 0 && restKey(s) !in gb.rested) out += Choice("rest", "Перевязать раны и передохнуть" + (Checks.bandage(s)?.let { " ($it)" } ?: ""), "rest")
        val freshTalk = near.take(2).any { talkKey(it.name, s) !in gb.talked }
        if (gb.noise > 0) out += Choice("wait", "Переждать в укрытии, пока всё стихнет", "wait")
        else if (!freshTalk && out.none { it.kind == "search" }) out += Choice("wait", "Затаиться и понаблюдать", "wait")
        return out
    }

    /** Перед опасностью: что можно сделать, решают вещи героя и сам противник. */
    private fun threatChoices(s: GameState, c: Combat): List<Choice> {
        val out = ArrayList<Choice>()
        val t = Checks.traits(c.enemy)
        Checks.firearm(s)?.let { f -> Checks.fireAmmo(s)?.let { a -> out += Choice("shoot:fire", "Выстрелить: $f (${a.name}: ${a.qty}) — громко", "shoot", "fire") } }
        if (!c.close) Checks.bow(s)?.let { b -> Checks.bowAmmo(s)?.let { a -> out += Choice("shoot:bow", "Выстрелить: $b (${a.name}: ${a.qty})", "shoot", "bow") } }
        val w = Checks.melee(s)
        out += Choice("hit", if (w.bare) "Драться голыми руками" else "Ударить: ${w.name}", "hit")
        if (("beast" in t || "undead" in t) && "fire" !in c.tried) Checks.fire(s)?.let { out += Choice("fire", "Отпугнуть огнём: $it", "fire", it) }
        if ("human" in t && "parley" !in c.tried) out += Choice("parley", "Попробовать договориться", "parley")
        if ("hide" !in c.tried && (Checks.isDark(s.location) || (c.round == 0 && !c.ambush))) out += Choice("hide", "Затаиться и переждать", "hide")
        out += Choice("flee", if ("fast" in t) "Вырваться и бежать (он быстрый)" else "Вырваться и бежать", "flee")
        return out
    }

    /** У запертого места: каждый способ — один раз на этапе сюжета. */
    private fun obstacleChoices(s: GameState, gb: Gamebook): List<Choice> {
        val p = gb.obstacle
        fun fresh(way: String) = triedKey(way, p, s) !in gb.tried
        val out = ArrayList<Choice>()
        if (fresh("pick")) Checks.lockTool(s)?.let { out += Choice("pick", "Вскрыть замок: $it", "pick", it) }
        if (fresh("force")) out += Choice("force", "Пробиться силой — громко", "force")
        if (fresh("climb")) out += Choice("climb", "Искать обходной путь" + (Checks.rope(s)?.let { " ($it)" } ?: ""), "climb")
        out += Choice("retreat", "Отступить", "retreat")
        return out
    }

    /** Один шаг игры: изменяемое состояние и то, что о нём будет рассказано. */
    private class Step(var s: GameState, var gb: Gamebook, val rng: Random, val books: BookRepository, val director: (GameState, String) -> StoryDirector.Beat) {
        var action = ""; var note = ""; var beat = ""; var rules = ""; var lead = ""; var fight = false; var tail = ""
        val important = ArrayList<String>()
        fun journal(t: String) { s = s.copy(journal = (s.journal + "§${gb.para}: $t").takeLast(200), storyFacts = (s.storyFacts + t).takeLast(40)) }
        fun check(what: String, mods: List<Mod>): Checks.Roll {
            val r = Checks.roll(rng, Checks.common(s, gb.wounds) + mods)
            note += Checks.rollText(what, r) + " "
            return r
        }
        fun wound(why: String) {
            gb = gb.copy(wounds = gb.wounds + 1)
            note += when (gb.wounds) { 1 -> "Вы ранены. "; 2 -> "Вы тяжело ранены. "; else -> "" }
            if (gb.wounds < 3) important += why + if (gb.wounds == 2) " Рана тяжёлая: ещё одна может стать последней." else ""
        }
        fun noise(n: Int) { gb = gb.copy(noise = (gb.noise + n).coerceAtMost(2)) }
        fun gold(d: Int) { s = s.copy(hero = s.hero.copy(gold = (s.hero.gold + d).coerceAtLeast(0))) }
        fun take(item: String) { s = s.copy(inventory = s.inventory.filter { it.name != item }) }
        fun spend(item: Item) { s = s.copy(inventory = s.inventory.mapNotNull { if (it.id == item.id && it.name == item.name) (if (it.qty > 1) it.copy(qty = it.qty - 1) else null) else it }) }
        fun clue(source: String) { val b = director(s.copy(gamebook = gb), source); s = b.state.copy(gamebook = s.gamebook); beat = b.text }

        fun threat(enemy: String, from: String, ambush: Boolean, text: String, hits: Int = Checks.hits(enemy, s.stage)) {
            val c = Combat(enemy, 0, hits, 0, from, ambush)
            gb = gb.copy(combat = c)
            note += "Опасность: $enemy. " + Checks.describe(s, c) + " "
            important += text
            // Фраза по правилам в конце страницы: так опасность не потеряется, даже если модель о ней промолчит.
            tail = if (ambush) pick(listOf("Засада! Прямо на вас бросается $enemy.", "Вдруг из засады на вас бросается $enemy."), gb.para)
                   else pick(listOf("Но вы здесь не одни: путь преграждает $enemy.", "И тут вы замечаете опасность: впереди $enemy."), gb.para)
        }

        /** Приход в место: поручение, противник, шум, событие в пути или новая часть истории. */
        fun arrive(target: String, from: String, viaLock: Boolean) {
            val first = gb.visited.none { same(it, target) }
            s = s.copy(location = target); gb = gb.copy(visited = (gb.visited + target).distinct(), obstacle = "")
            if (action.isEmpty()) action = "отправиться в место: $target"
            // Поручение «побывать в месте» выполнено, как только герой туда пришёл.
            gb.errands.firstOrNull { it.kind == "visit" && it.status == "active" && same(it.target, target) }?.let { e ->
                gb = gb.copy(errands = gb.errands.map { if (it === e) it.copy(status = "done") else it })
                important += "Вы побывали там, куда вас посылал персонаж по имени ${e.giver}: теперь можно вернуться с рассказом."
            }
            val enemy = if (first) enemyFor(s.copy(gamebook = gb), books, target) else null
            // Шум не проходит даром: после выстрела или выбитой двери по следу могут прийти.
            val noisy = gb.noise
            gb = gb.copy(noise = 0)
            val hunted = enemy == null && noisy > 0 && (noisy >= 2 || d6(rng) <= 3)
            val road = if (enemy == null && !hunted && !first && !viaLock) roadEvent(this, from, target) else false
            when {
                enemy != null -> threat(enemy, from, false, "Здесь вас поджидает опасность: $enemy. Схватка вот-вот начнётся; что делать — решать вам.")
                hunted -> { val e = ambusher(s, books, "noise:$target"); threat(e, from, true, "Шум не прошёл даром: по вашему следу шёл $e, и здесь он нападает из засады. Опасность ещё не позади.") }
                road -> {}
                else -> {
                    // Новое место само рассказывает часть истории.
                    if (first) { journal("новое место: $target"); clue("place:$target") }
                }
            }
        }
    }

    fun apply(state: GameState, choiceId: String, rng: Random, books: BookRepository, director: (GameState, String) -> StoryDirector.Beat): Outcome {
        val gb0 = state.gamebook ?: throw IllegalStateException("это не книга-игра")
        val choice = if (choiceId == "start") Choice("start", "", "start") else choices(state).firstOrNull { it.id == choiceId } ?: throw IllegalArgumentException("такого выбора сейчас нет")
        val st = Step(state.copy(timeTick = state.timeTick + 1), gb0.copy(para = gb0.para + 1, dice = "", combat = gb0.combat?.let { migrate(it) }), rng, books, director)

        with(st) {
            when (choice.kind) {
                "start" -> {
                    action = "оглядеться и вспомнить, что привело вас сюда"; note = gb0.dice
                    s = armed(s, books)
                }
                "talk" -> {
                    val npc = s.findNpc(choice.target)!!
                    action = "расспросить ${Morph.accusative(npc.name, true)} о том, что здесь происходит"
                    // Разговор двигает сюжет: на каждом этапе собеседник даёт одну зацепку из книги.
                    val key = talkKey(npc.name, s)
                    // Персонаж знает свою главу и следующую. О дальнейшем он заговорит, только когда все открытые места уже пройдены.
                    val home = books.entities(s.bookId, "person").firstOrNull { it.name == npc.name }?.firstChapter ?: 0
                    val explored = s.knownLocations.all { p -> s.lockedLocations.any { same(it, p) } || gb.visited.any { same(it, p) } }
                    if (key !in gb.talked && home < s.stage - 1 && !explored) {
                        gb = gb.copy(talked = (gb.talked + key).takeLast(120))
                        important += "${npc.name} не знает, что случилось дальше: новые сведения придётся искать в других местах."
                    } else if (key !in gb.talked) {
                        gb = gb.copy(talked = (gb.talked + key).takeLast(120))
                        s = s.copy(characters = s.characters.map { if (it.id == npc.id) it.copy(relation = (it.relation + 1).coerceAtMost(10)) else it })
                        clue("talk:${npc.name}")
                        if (beat.isNotEmpty()) journal("${npc.name} рассказывает важное")
                    } else important += "${npc.name} уже рассказал всё, что знал; сейчас он лишь коротко отвечает."
                }
                "search" -> search(st)
                "go" -> {
                    val target = choice.target
                    val locked = s.lockedLocations.firstOrNull { same(it, target) }
                    val key = s.inventory.firstOrNull { Checks.isKey(it.name) }
                    if (locked != null && key == null) {
                        // Ключа нет — но запертое не значит недоступное: можно вскрыть, пробиться или найти обход.
                        gb = gb.copy(obstacle = locked)
                        action = "подойти к запертому месту: $target"; note = "Заперто. "
                        important += "Путь в место «$target» заперт, ключа у вас нет. Можно попробовать пробраться иначе — или отступить."
                    } else {
                        if (locked != null) { s = s.copy(lockedLocations = s.lockedLocations - locked); note = "«${key!!.name}» подходит к замку. "; important += "Вы отпираете путь предметом «${key.name}» и входите." }
                        arrive(target, s.location, locked != null)
                    }
                }
                "pick", "force", "climb" -> obstacle(st, choice)
                "retreat" -> {
                    action = "отступить от запертого места: ${gb.obstacle}"
                    important += "Вы отступаете от места «${gb.obstacle}»: этот путь пока закрыт."
                    gb = gb.copy(obstacle = "")
                }
                "shoot", "hit", "fire", "parley", "hide", "flee" -> threatStep(st, choice)
                "rest" -> {
                    action = "перевязать раны и передохнуть"
                    gb = gb.copy(rested = (gb.rested + restKey(s)).takeLast(60))
                    val noisy = gb.noise > 0
                    if (noisy && d6(rng) <= 3) {
                        // На шум приходят — передохнуть не дают.
                        val e = ambusher(s, books, "rest:${s.location}")
                        val back = gb.visited.lastOrNull { !same(it, s.location) }.orEmpty()
                        gb = gb.copy(noise = 0)
                        threat(e, back, true, "Отдохнуть не удаётся: на недавний шум приходит $e и нападает. Опасность ещё не позади.")
                    } else {
                        val band = Checks.bandage(s)
                        if (band != null) { take(band); gb = gb.copy(wounds = 0, noise = 0); note = "Перевязка ($band): раны затянулись. "; important += "Вы перевязываете раны (пригодилось: $band) и переводите дух. Боль уходит, вы снова в силах." }
                        else { gb = gb.copy(wounds = gb.wounds - 1, noise = 0); note = "Привал: одной раной меньше. "; important += "Вы перевязываете раны чем придётся и переводите дух. Становится легче." }
                    }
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
                    clue("deliver:${npc.name}")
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
                    val reward = REWARDS[Text.stemKey(npc.name).sumOf { it.code } % REWARDS.size].let { if (it == "heal" && gb.wounds == 0) "gold" else it }
                    when (reward) {
                        "gold" -> { val g = d6(rng) + 2; gold(g); note = "Награда: монет $g."; important += "Вы возвращаетесь с рассказом: $what. В благодарность ${npc.name} даёт вам несколько монет." }
                        "heal" -> { gb = gb.copy(wounds = 0); note = "Награда: раны перевязаны."; important += "Вы возвращаетесь с рассказом: $what. ${npc.name} в благодарность перевязывает ваши раны, и вам становится легче." }
                        else -> { note = "Награда: новости."; important += "Вы возвращаетесь с рассказом: $what. В благодарность ${npc.name} рассказывает то, чего вы ещё не знали."; clue("deliver:report:${npc.name}") }
                    }
                    journal("поручение выполнено: ${npc.name}")
                }
                else -> {
                    if (gb.noise > 0) { action = "переждать в укрытии, пока всё стихнет"; gb = gb.copy(noise = 0); important += "Вы пережидаете в укрытии. Шум стихает, по вашему следу больше никто не идёт." }
                    else action = "затаиться и понаблюдать"
                    clue("wait:${s.location}")
                }
            }

            if (gb.wounds >= 3) {
                lead = gb.combat?.let { "${cap(it.enemy)} наносит последний удар, и силы оставляют вас." }.orEmpty()
                // Гибель в стычке — короткая страница о ней; гибель от ловушки — обычная.
                fight = gb.combat != null
                gb = gb.copy(dead = true, combat = null, obstacle = ""); note += "Раны смертельны."; rules = ""
                important.clear(); important += "Вы погибаете. Это конец пути — опиши гибель коротко и без натурализма."
                journal("герой погиб")
            } else if (gb.combat == null && gb.obstacle.isEmpty() && isFinale(s.copy(gamebook = gb), books)) {
                gb = gb.copy(won = true)
                val goal = s.quests.firstOrNull { !it.id.startsWith("errand:") }?.title ?: "разгадать тайну этих мест"
                important += "Это финал: вы достигаете цели («$goal»). Опиши развязку."
                s = s.copy(quests = s.quests.map { if (it.id.startsWith("errand:")) it else it.copy(status = "done") }); journal("цель достигнута")
            }
            gb = gb.copy(dice = note.trim())
            // Сюжет продвинулся — на карте появляются места из новых глав книги.
            val open = books.entities(s.bookId).filter { it.kind in PLACE_KINDS && it.firstChapter <= s.stage }.map { it.name }
            s = s.copy(knownLocations = (s.knownLocations + open).distinctBy { Text.stemKey(it) }.take(40))
            s = s.copy(gamebook = gb)
            s = s.copy(gamebook = gb.copy(choices = choices(s)))
            return Outcome(s, action, note.trim(), beat, important.toList(), rules, lead, fight, if (gb.dead) "" else tail)
        }
    }

    /** Обыск: важная вещь из книги находится всегда (иначе неудачный бросок завёл бы сюжет в тупик); бросок решает остальное. */
    private fun search(st: Step) = with(st) {
        action = "тщательно обыскать это место"
        gb = gb.copy(searched = gb.searched + s.location)
        val lore = books.search(s.bookId, s.location, 3).joinToString(" ") { it.text }
        val loreStems = Text.stems(lore).toSet()
        val item = books.entities(s.bookId, "item").map { it.name }
            .filter { ' ' in it && !Text.mentions(it, "монета") && !Text.mentions(it, "печать") && Text.stems(it).all { w -> w in loreStems } && s.findItem(it) == null }
            .sortedBy { if (Checks.isKey(it)) 0 else 1 }.firstOrNull()
        if (item != null) {
            val before = s.inventory.size
            s = armed(s.copy(inventory = s.inventory + Item(Text.slug(item), item)), books)
            val extra = s.inventory.drop(before + 1).joinToString { "${it.name} (${it.qty})" }
            note = "Найдено: $item${if (extra.isEmpty()) "" else "; рядом — $extra"}. "
            important += "Вы находите здесь: $item." + if (extra.isEmpty()) "" else " Рядом лежат: $extra."; journal("найдено: $item")
        }
        val r = check("Обыск", emptyList())
        when (r.tier) {
            2 -> { val g = d6(rng); gold(g); note += "Заодно найдено монет: $g."; important += "Заодно вы находите несколько монет." }
            1 -> { noise(1); note += "Шум: что-то падает с грохотом."; important += "Обыскивая, вы задеваете что-то, и оно с грохотом падает. Шум мог кто-то услышать." }
            else -> wound("При обыске вы попадаете в ловушку и ранены.")
        }
    }

    /** Запертое место без ключа: вскрыть замок, пробиться силой, найти обходной путь. */
    private fun obstacle(st: Step, choice: Choice) = with(st) {
        val place = gb.obstacle
        gb = gb.copy(tried = (gb.tried + triedKey(choice.kind, place, s)).takeLast(120))
        val r: Checks.Roll
        var open = false
        when (choice.kind) {
            "pick" -> {
                val tool = choice.target
                action = "вскрыть замок: $place"
                r = check("Взлом замка", listOf(Mod(tool, if (Checks.hasWord(tool, listOf("отмычк"))) 1 else 0)))
                when (r.tier) {
                    2 -> { open = true; important += "Замок поддаётся ($tool) — тихо, без единого звука." }
                    1 -> { open = true
                        if (Checks.hasWord(tool, listOf("отмычк", "проволок", "шпильк"))) { take(tool); important += "Замок поддаётся, но инструмент («$tool») ломается в скважине." }
                        else { noise(1); important += "Замок поддаётся, но с громким скрежетом: его могли услышать." } }
                    else -> { noise(1); important += "Замок не поддаётся, а скрежет металла разносится далеко." }
                }
            }
            "force" -> {
                action = "пробиться силой: $place"
                val w = Checks.melee(s)
                r = check("Пробиться силой", if (w.heavy) listOf(Mod(w.name, 1)) else emptyList())
                noise(1)
                when (r.tier) {
                    2 -> { open = true; important += "Преграда не выдерживает и с грохотом поддаётся. Шум разносится далеко." }
                    1 -> { open = true; wound("Вы прорываетесь внутрь, но ранитесь об обломки. Грохот разносится далеко.") }
                    else -> wound("Преграда держится, а вы только ушиблись. Грохот разносится далеко.")
                }
            }
            else -> {
                action = "искать обходной путь: $place"
                val rope = Checks.rope(s)
                r = check("Обходной путь", if (rope != null) listOf(Mod(rope, 1)) else emptyList())
                when (r.tier) {
                    2 -> { open = true; important += "Вы находите обходной путь — через пролом, окно или крышу — и пробираетесь внутрь." }
                    1 -> { open = true; wound("Вы находите обходной путь, но срываетесь и ранитесь, пока пробираетесь внутрь.") }
                    else -> important += "Обходного пути не видно: вы обшариваете всё вокруг, но напрасно."
                }
            }
        }
        if (open) {
            s = s.copy(lockedLocations = s.lockedLocations.filter { !same(it, place) })
            journal("пробрались: $place")
            val a = action
            arrive(place, s.location, true)
            action = a
        }
    }

    /** Опасность: исход решает бросок, обстоятельства — вещи героя, свет, раны, засада, свойства противника. */
    private fun threatStep(st: Step, choice: Choice) = with(st) {
        val c = gb.combat!!
        val e = c.enemy; val t = Checks.traits(e); val k = c.round + gb.para
        val base = if (c.ambush && c.round == 0) listOf(Mod("засада", -1)) else emptyList()
        var dmg = 0; var hurt = false; var close = c.close
        var end = ""          // win — повержен, gone — ушёл, talk — договорились, escape — вы ушли
        val lines = ArrayList<String>()
        val tried = (c.tried + choice.kind).distinct()
        when (choice.kind) {
            "shoot" -> if (choice.target == "fire") {
                val gun = Checks.firearm(s)!!; Checks.fireAmmo(s)?.let { spend(it) }
                action = "выстрелить: $gun, противник — $e"
                val r = check("Выстрел", base + Mod(gun, 1))
                noise(if (r.tier == 1) 2 else 1)
                when (r.tier) {
                    2 -> { dmg = 2; lines += pick(listOf("Грохочет выстрел — пуля находит цель.", "Вы стреляете почти не целясь, и выстрел попадает."), k) }
                    1 -> { dmg = 1; lines += "Выстрел попадает, но грохот разносится далеко: теперь о вас знает вся округа." }
                    else -> { hurt = true; lines += "Выстрел уходит мимо, и $e бросается на вас." }
                }
            } else {
                val bow = Checks.bow(s)!!; Checks.bowAmmo(s)?.let { spend(it) }
                action = "выстрелить: $bow, противник — $e"
                val r = check("Выстрел", base + (if ("armored" in t) listOf(Mod("броня", -1)) else emptyList()))
                when (r.tier) {
                    2 -> { dmg = 2; lines += "Выстрел точен и попадает в цель." }
                    1 -> { dmg = 1; close = true; lines += "Выстрел попадает, но $e уже рядом: стрелять больше не выйдет." }
                    else -> { close = true; lines += "Выстрел уходит мимо, а $e уже рядом: стрелять больше не выйдет." }
                }
            }
            "hit" -> {
                val w = Checks.melee(s)
                action = "ударить: ${w.name}, противник — $e"
                val mods = ArrayList(base)
                if (w.heavy) mods += Mod(w.name, 1)
                if (w.bare && ("tough" in t || "armored" in t)) mods += Mod("голые руки", -1)
                else if (!w.heavy && "armored" in t) mods += Mod("броня", -1)
                if ("undead" in t) mods += if (w.silver) Mod("серебро", 1) else Mod("нежить", -1)
                val r = check("Удар", mods)
                when (r.tier) {
                    2 -> { dmg = if (w.heavy) 2 else 1; lines += if (w.bare) pick(listOf("Вы бьёте первым и попадаете.", "Вы сбиваете противника тяжёлым толчком."), k) else pick(listOf("Вы бьёте первым — удар находит цель.", "Короткий взмах — и вы достаёте противника."), k) }
                    1 -> { dmg = 1; hurt = true; lines += "Вы достаёте противника, но и сами пропускаете удар." }
                    else -> { hurt = true; lines += pick(listOf("$e опережает вас.", "Вы не успеваете: $e бьёт первым."), k).let(::cap) }
                }
            }
            "fire" -> {
                val f = choice.target
                action = "отпугнуть огнём: $f, противник — $e"
                val r = check("Огонь", base + Mod(if ("undead" in t) "нежить боится огня" else "зверь боится огня", 1))
                when (r.tier) {
                    2 -> { end = "gone"; lead = "${cap(e)} пятится от огня и скрывается." }
                    1 -> { end = "gone"; take(f)
                        // Цена есть всегда: огонь гаснет, а фонарь или лампа в суматохе разбиваются.
                        lead = "${cap(e)} пятится от огня и скрывается." + if (Checks.burnsOut(f)) " Но огонь гаснет: вещь «$f» больше не поможет." else " Но в суматохе вещь «$f» падает и разбивается." }
                    else -> { hurt = true; lines += "Огонь не пугает противника: $e бросается на вас." }
                }
            }
            "parley" -> {
                action = "попробовать договориться, противник — $e"
                val armed = (Checks.firearm(s) != null && Checks.fireAmmo(s) != null) || Checks.melee(s).heavy
                val r = check("Уговоры", base + (if (armed) listOf(Mod("оружие на виду", 1)) else emptyList()))
                when (r.tier) {
                    2 -> { end = "talk"; lead = "Слова действуют: $e опускает оружие и, помедлив, уходит." }
                    1 -> if (s.hero.gold > 0) { val g = minOf(3, s.hero.gold); gold(-g); end = "gone"; lead = "$e соглашается уйти — но не даром: забирает у вас монеты ($g).".let(::cap) }
                         else lines += "$e требует плату, а платить вам нечем. Разговор окончен.".let(::cap)
                    else -> { hurt = true; lines += "$e не слушает — и бьёт.".let(::cap) }
                }
            }
            "hide" -> {
                action = "затаиться, противник — $e"
                val mods = ArrayList(base)
                if (Checks.isDark(s.location)) mods += Mod("темнота укрывает", 1)
                if (gb.noise > 0) mods += Mod("шум", -1)
                val r = check("Укрыться", mods)
                when (r.tier) {
                    2 -> { end = "gone"; lead = "Вы замираете в тени, и ${e} проходит мимо, не заметив вас." }
                    1 -> { end = "escape"; important += "Вы тихо, шаг за шагом, отступаете и уходите туда, откуда пришли: $e вас так и не заметил." }
                    else -> { hurt = true; lines += "$e замечает вас — укрыться не вышло.".let(::cap) }
                }
            }
            else -> {
                action = "вырваться и бежать, противник — $e"
                val r = check("Бегство", base + (if ("fast" in t) listOf(Mod("он быстрый", -1)) else emptyList()))
                when (r.tier) {
                    2 -> { end = "escape"; important += "Вы вырываетесь и бежите туда, откуда пришли: $e остаётся позади." }
                    1 -> { end = "escape"
                        if (s.hero.gold > 0) { val g = (s.hero.gold + 1) / 2; gold(-g); note += "Потеряно монет: $g. "; important += "Вы вырываетесь и бежите туда, откуда пришли, но в спешке теряете часть монет: $e остаётся позади." }
                        else { important += "Вы вырываетесь и бежите туда, откуда пришли: $e остаётся позади."; wound("Уходя, вы всё-таки пропускаете удар.") } }
                    else -> { hurt = true; lines += "Вырваться не удаётся: $e настигает вас." }
                }
            }
        }
        if (hurt) { wound("${cap(e)} ранит вас."); lines += if (gb.wounds >= 2) "Вы тяжело ранены — ещё одна рана может стать последней." else "Вы ранены." }
        val left = c.stamina - dmg
        when {
            gb.wounds >= 3 -> {}
            left <= 0 -> {
                gb = gb.copy(combat = null, kills = gb.kills + 1); fight = true
                important += "Вы побеждаете: $e повержен."; journal("побеждён: $e")
                lead = if (choice.kind == "shoot") "Выстрел достигает цели: $e больше не поднимется." else pick(listOf("Ваш удар достигает цели, и всё кончено: $e больше не поднимется.", "Ещё один удар — и всё стихает: $e больше не встанет."), k)
                if ("human" in t) { val g = d6(rng) / 2 + 1; gold(g); note += "Добыча: монет $g."; important += "У поверженного находятся монеты." }
            }
            end == "gone" || end == "talk" -> {
                gb = gb.copy(combat = null); fight = true
                important += "$e уходит, опасность позади.".let(::cap); journal("опасность миновала: $e")
                if (end == "talk") { important += "На прощание $e обмолвился кое о чём."; clue("parley:$e") }
            }
            end == "escape" -> {
                val back = c.cameFrom.ifEmpty { s.location }
                gb = gb.copy(combat = null); s = s.copy(location = back); journal("ушли от опасности: $e")
            }
            else -> {
                gb = gb.copy(combat = c.copy(stamina = left, round = c.round + 1, close = close, tried = tried))
                if (dmg > 0) lines += "${cap(e)} ещё держится."
                important += "Опасность ещё не позади: $e рядом."
                // Пока опасность не позади, страница пишется по правилам, без модели: исход всё равно решил бросок.
                rules = (if (c.ambush && c.round == 0) "Нападение застаёт вас врасплох. " else "") + lines.joinToString(" ")
            }
        }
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

    /** Событие в пути (только при возвращении в уже знакомое место). Возвращает true, если что-то случилось. */
    private fun roadEvent(st: Step, from: String, to: String): Boolean = with(st) {
        // Короткое приключение — без событий; обычное — примерно каждый третий переход; длинное — каждый второй.
        val chance = when (gb.length) { 0 -> return false; 1 -> 3; else -> 2 }
        if (same(from, to) || d6(rng) > 6 / chance) return false
        when (d6(rng)) {
            1 -> { val e = ambusher(s, books, "road:$to"); note += "В пути: засада. "; threat(e, from, true, "По дороге из места «$from» на вас из засады нападает $e. Опасность ещё не позади.", hits = 1) }
            2 -> { note += "В пути: встреча. "; important += "По дороге вы встречаете путника, и он делится новостью."; clue("road:${Text.stemKey(from)}>${Text.stemKey(to)}") }
            3 -> if (gb.wounds > 0) { gb = gb.copy(wounds = gb.wounds - 1); note += "В пути: травница перевязала раны. "; important += "По дороге вы встречаете травницу: она перевязывает ваши раны и не берёт платы." }
                 else { val g = d6(rng) / 2 + 1; gold(g); note += "В пути: подработка, монет $g. "; important += "По дороге вы помогаете вытащить застрявшую телегу, и хозяин платит вам несколько монет." }
            4 -> { val g = d6(rng); gold(g); note += "В пути: найдено монет $g. "; important += "В придорожной траве вы замечаете обронённый кем-то кошель с монетами." }
            5 -> {
                note += "В пути: трудная дорога. "
                val rope = Checks.rope(s)
                val r = check("Трудная дорога", if (rope != null) listOf(Mod(rope, 1)) else emptyList())
                when (r.tier) {
                    2 -> important += "Дорога выдаётся трудной и опасной, но вы проходите её без вреда."
                    1 -> if (s.hero.gold > 0) { val g = minOf(2, s.hero.gold); gold(-g); note += "Потеряно монет: $g. "; important += "Дорога выдаётся трудной: вы проходите, но на крутом склоне теряете несколько монет." }
                         else important += "Дорога выдаётся трудной: вы долго плутаете, но в конце концов выходите куда нужно."
                    else -> wound("Дорога выдаётся трудной: вы срываетесь на крутом склоне и ранитесь.")
                }
            }
            else -> { gb = gb.copy(wounds = (gb.wounds - 1).coerceAtLeast(0), noise = 0); note += "В пути: ночлег у костра. "; important += "Вы ночуете у костра под открытым небом и набираетесь сил." }
        }
        true
    }
}
