package ru.livebook.core.game

import ru.livebook.core.lore.BookRepository
import ru.livebook.core.model.Text
import java.util.concurrent.ConcurrentHashMap

/**
 * Проверки страницы после модели: то, что маленькая модель путает чаще всего, ловится правилами.
 * — Вещи не из мира книги («пистолет» у трактирщицы в мире мечей). Слово считается чужим, только если в самой книге его нет:
 *   в фантастике тот же пистолет законен.
 * — Героя называют по имени в третьем лице, хотя страница обращается к читателю на «вы».
 */
object WorldCheck {
    /** Основы слов из нашего времени (с границей слова в начале; исключения — чтобы не задеть «поездку», «автоматона», «метроном»). */
    private val MODERN = listOf(
        "пистолет", "револьвер", "винтовк", "ружь[её]", "автомат(?!он)", "пулем[её]т", "телефон", "смартфон", "компьютер", "ноутбук", "интернет",
        "радиоприём", "телевиз", "выхлоп", "автомобил", "мотоцикл", "поезд(?!к)", "самол[её]т", "вертол[её]т", "электрич", "лампочк", "полиц",
        "бензин", "сигарет", "пластик", "асфальт", "джинс", "метро(?!н)", "фотоаппарат", "фотограф", "батаре", "аккумулятор",
        // Игровые термины: рассказ не должен говорить о кубиках и бросках (если их нет в самой книге).
        "кубик",
    ).map { it to Regex("(?<![а-яё])$it[а-яё]*", RegexOption.IGNORE_CASE) }

    private val allowed = ConcurrentHashMap<String, Set<String>>()

    /** Какие «современные» слова встречаются в самой книге (считается один раз на книгу). */
    private fun allowedFor(books: BookRepository, bookId: String): Set<String> = allowed.getOrPut(bookId) {
        val text = books.chapters(bookId).joinToString(" ") { it.text }
        MODERN.filter { (_, re) -> re.containsMatchIn(text) }.map { it.first }.toSet()
    }

    /** Чужие миру книги слова в тексте (пусто — всё в порядке). */
    fun alien(books: BookRepository, bookId: String, text: String): List<String> {
        val ok = allowedFor(books, bookId)
        return MODERN.filter { (k, re) -> k !in ok && re.containsMatchIn(text) }.map { (_, re) -> re.find(text)!!.value.lowercase() }
    }

    /** Героя назвали по имени вне прямой речи (имя — не имя кого-то из персонажей рядом). В репликах «Арсений, постой!» имя законно. */
    fun namesHero(text: String, hero: String, others: List<String>): Boolean {
        val name = Text.words(hero).firstOrNull { it.length >= 3 } ?: return false
        val stem = Text.stem(name)
        if (others.any { o -> Text.stems(o).any { it == stem } }) return false
        // Имя в любом падеже: «Радима», «Радиму» — от имени без последней гласной ещё до трёх букв окончания.
        // Грубая основа здесь не годится: у «Радима» она «рад», и под подозрение попало бы «вы рады».
        val root = if (name.last() in "аяйьео") name.dropLast(1) else name
        // Модель коверкает имя («Арсенею» вместо «Арсению»): при основе от 4 букв годится и слово, которое с неё начинается.
        return Text.words(text.replace(Regex("«[^»]*»?"), " ")).any { w -> w == name || (root.length >= 3 && w.startsWith(root) && w.length - root.length <= 3)
            || (stem.length >= 4 && w.startsWith(stem) && w.length - stem.length <= 3) }
    }

    /** Предложения без чужих слов, без имени героя и (если дан список известных имён [known]) без имён, которых нет в книге. */
    fun clean(books: BookRepository, bookId: String, text: String, hero: String, others: List<String>, known: List<String>? = null): String =
        Text.splitSentences(text).filter { st -> instruction(st) == null && alien(books, bookId, st).isEmpty() && !namesHero(st, hero, others) && (known == null || invented(books, bookId, st, known) == null) }.joinToString(" ")

    /** Слова с заглавной буквы — кандидаты в имена и названия. */
    private val CAP = Regex("(?<![А-ЯЁа-яё])[А-ЯЁ][а-яё]+")
    private val POLITE = setOf("вы", "вас", "вам", "вами", "ваш", "ваша", "ваше", "ваши", "вашего", "вашей", "вашему", "вашим", "вашими", "вашу", "ваших", "вашем")
    private val vocab = ConcurrentHashMap<String, Set<String>>()

    /** Основы всех слов книги (считается один раз на книгу). */
    private fun vocabFor(books: BookRepository, bookId: String): Set<String> = vocab.getOrPut(bookId) {
        books.chapters(bookId).flatMapTo(HashSet()) { Text.stems(it.text) }
    }

    /**
     * Имя или название с заглавной буквы посреди предложения, которого нет в книге: модель выдумала город или человека
     * («Белгород»). Начало предложения и слово после кавычки или тире не проверяются: там заглавная буква законна.
     */
    fun invented(books: BookRepository, bookId: String, text: String, known: List<String>): String? {
        val voc = vocabFor(books, bookId)
        val knownStems = known.flatMapTo(HashSet()) { Text.stems(it) }
        for (m in CAP.findAll(text)) {
            val before = text.substring(0, m.range.first).trimEnd()
            if (before.isEmpty() || before.last() in "«„\"“—–-(:….!?") continue
            if (Text.norm(m.value) in POLITE) continue
            val st = Text.stem(m.value)
            if (st in voc || st in knownStems) continue
            // Грубая основа знает не все окончания («Главных ворот»): годится слово книги с тем же началом.
            if (st.length >= 5 && voc.any { it.startsWith(st.take(5)) }) continue
            return m.value
        }
        return null
    }

    /**
     * Персонаж книги, которого на этой странице быть не должно: его нет рядом и о нём не говорят факты страницы
     * (выбор читателя, важное, зацепка). Считаются только упоминания с заглавной буквы — так «Мира» не путается с «миром».
     */
    fun absent(text: String, characters: List<String>, allowed: List<String>, facts: String): String? {
        val caps = CAP.findAll(text).mapTo(HashSet()) { Text.stem(it.value) }
        if (caps.isEmpty()) return null
        val ok = allowed.flatMapTo(HashSet()) { Text.stems(it) }
        val factStems = Text.stems(facts).toSet()
        return characters.firstOrNull { c ->
            val cs = Text.stems(c).filter { it.length >= 3 }
            cs.any { it in caps } && cs.none { it in ok || it in factStems }
        }
    }

    private val YOU = Regex("(?<![а-яё])вы(?![а-яё])", RegexOption.IGNORE_CASE)
    private val SHOOT = Regex("(?<![а-яё])(вы)?стрел(ял|яе|яй|ил|ит|ять|ьнул)[а-яё]*", RegexOption.IGNORE_CASE)
    private val RANGED = listOf("лук", "арбалет", "пращ", "пистолет", "ружь", "ружье", "мушкет", "самострел")
    private val OWN_WEAPON = Regex("(?<![а-яё])ваш(?:им|его|ему|ей|ем|у|а|е)?\\s+(меч|кинжал|нож|топор|копь|лук|арбалет|булав|секир|шпаг|сабл|клинок|клинк|молот|дубин|посох)[а-яё]*", RegexOption.IGNORE_CASE)
    private val MELEE = listOf("меч", "кинжал", "нож", "топор", "копь", "булав", "секир", "шпаг", "сабл", "клинок", "молот", "дубин", "посох")

    /** Герой пользуется оружием, которого у него нет: «вы стреляли» без лука, «ваш меч» без меча. */
    fun unarmed(text: String, items: List<String>): String? {
        val inv = items.joinToString(" ") { Text.norm(it) }
        if (YOU.containsMatchIn(text) && RANGED.none { it in inv }) SHOOT.find(text)?.let { return it.value }
        OWN_WEAPON.find(text)?.let { m ->
            val w = Text.norm(m.groupValues[1])
            val has = if (w.startsWith("клин")) MELEE.any { it in inv } else w.take(4) in inv
            if (!has) return m.value
        }
        return null
    }

    /** Все проверки страницы разом: причина, по которой предложение не показывается, или null. */
    /** Указание из запроса, переписанное в текст («…исход уже описан — расскажи, что было…»). В репликах в кавычках такие слова законны. */
    private val ORDER = Regex("(?<![а-яё])(расскажи|опиши|напиши|не повторяй)(?![а-яё])|исход уже описан|предложени[яй] о том", RegexOption.IGNORE_CASE)
    fun instruction(text: String): String? = ORDER.find(text.replace(Regex("«[^»]*»?"), " "))?.value?.lowercase()

    fun problem(books: BookRepository, bookId: String, sentence: String, hero: String, others: List<String>,
                characters: List<String>, allowedNames: List<String>, facts: String, items: List<String>, known: List<String>): String? =
        instruction(sentence)?.let { "указание из запроса в тексте: $it" }
            ?: alien(books, bookId, sentence).firstOrNull()?.let { "вещь не из мира книги: $it" }
            ?: if (namesHero(sentence, hero, others)) "героя назвали по имени" else null
            ?: absent(sentence, characters, allowedNames, facts)?.let { "персонажа нет рядом: $it" }
            ?: unarmed(sentence, items)?.let { "оружия у героя нет: $it" }
            ?: invented(books, bookId, sentence, known)?.let { "имени нет в книге: $it" }

    fun forget(bookId: String) { allowed.remove(bookId); vocab.remove(bookId) }
}
