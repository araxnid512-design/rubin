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
        "бензин", "сигарет", "пластик", "асфальт", "джинс", "метро(?!н)", "фотоаппарат", "фотограф",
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
        val stem = Text.stems(hero).firstOrNull { it.length >= 3 } ?: return false
        if (others.any { o -> Text.stems(o).any { it == stem } }) return false
        return Text.stems(text.replace(Regex("«[^»]*»?"), " ")).any { it == stem }
    }

    /** Предложения без чужих слов и без имени героя. */
    fun clean(books: BookRepository, bookId: String, text: String, hero: String, others: List<String>): String =
        Text.splitSentences(text).filter { st -> alien(books, bookId, st).isEmpty() && !namesHero(st, hero, others) }.joinToString(" ")

    fun forget(bookId: String) { allowed.remove(bookId) }
}
