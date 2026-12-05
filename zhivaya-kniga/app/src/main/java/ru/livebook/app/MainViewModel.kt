package ru.livebook.app

import android.app.ActivityManager
import android.app.Application
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Debug
import android.provider.OpenableColumns
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import ru.livebook.core.game.BackupException
import ru.livebook.core.game.BenchResult
import ru.livebook.core.game.GameInfo
import ru.livebook.core.game.SlotInfo
import ru.livebook.core.game.TurnListener
import ru.livebook.core.game.TurnResult
import ru.livebook.core.importer.BookImportException
import ru.livebook.core.importer.BookImporter
import ru.livebook.core.llm.GameSettings
import ru.livebook.core.llm.GgufInspector
import ru.livebook.core.lore.BookInfo
import ru.livebook.core.lore.Entity
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Text
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

enum class Screen { LIBRARY, BOOK, GAME, SETTINGS }

data class FeedItem(val kind: String, val text: String, val meta: String = "")   // hero | narrator | system | notice

data class ModelUi(val installed: Boolean = false, val label: String = "", val busy: Boolean = false, val progress: Float = -1f, val error: String = "", val verified: Boolean = false)
data class ImportUi(val title: String, val done: Int = 0, val total: Int = 0, val bookId: String = "")
data class GameUi(
    val id: String, val title: String, val state: GameState, val feed: List<FeedItem> = emptyList(), val streaming: String = "", val status: String = "",
    val busy: Boolean = false, val suggestions: List<String> = emptyList(), val slots: List<SlotInfo> = emptyList(), val canUndo: Boolean = false, val lastStats: String = "",
)
data class Prefs(val detail: Boolean = false, val economy: Boolean = false, val suggestions: Boolean = true, val threads: Int = 4, val fontScale: Float = 1f, val bigOnly: Boolean = false, val ahead: Boolean = true, val length: Int = 1)

data class UiState(
    val screen: Screen = Screen.LIBRARY,
    val books: List<BookInfo> = emptyList(),
    val games: List<GameInfo> = emptyList(),
    val model: ModelUi = ModelUi(),
    /** Необязательная модель для подготовки квеста. */
    val prepModel: ModelUi = ModelUi(),
    val importing: ImportUi? = null,
    val book: BookInfo? = null,
    val entities: List<Entity> = emptyList(),
    val refine: Pair<Int, Int>? = null,
    val game: GameUi? = null,
    val prefs: Prefs = Prefs(),
    val bench: List<BenchResult> = emptyList(),
    val benchRunning: String = "",
    val pendingCharset: Uri? = null,
    /** Книга-игра: сколько страниц квеста уже написано для открытой книги и идёт ли подготовка. */
    val pages: Int = 0,
    val preparing: String = "",
    val message: String = "",
)

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private val c = (app as LiveBookApp).container
    private val _ui = MutableStateFlow(UiState())
    val ui: StateFlow<UiState> = _ui
    val voice = c.narrator.state
    val narrator get() = c.narrator

    /** Вся работа с моделью — в одном отдельном потоке, не в UI. */
    private val llmThread = Executors.newSingleThreadExecutor { r -> Thread(r, "livebook-llm").apply { priority = Thread.NORM_PRIORITY } }.asCoroutineDispatcher()
    private val cancelImport = AtomicBoolean(false)
    private val cancelRefine = AtomicBoolean(false)
    private var importJob: Job? = null

    init {
        loadPrefs()
        refreshLibrary()
        refreshModel()
        c.narrator.start()
        viewModelScope.launch(Dispatchers.IO) {
            // Сборка «всё в одном файле»: модель и голос лежат внутри APK и ставятся при первом запуске.
            if (!c.narrator.builtin.installed()) {
                val ok = runCatching { c.narrator.builtin.installFromAssetsIfBundled { done -> _ui.update { it.copy(model = it.model.copy(busy = true, label = "Первый запуск: распаковка голоса, ${done / 1048576} МБ")) } } }.getOrDefault(false)
                if (ok) { c.narrator.preferBuiltin = true; c.narrator.publish() }
                _ui.update { it.copy(model = it.model.copy(busy = false)) }
            }
            if (!c.llm.installed()) {
                val ok = runCatching { c.llm.installFromAssetsIfBundled { done, _ -> _ui.update { it.copy(model = it.model.copy(busy = true, label = "Первый запуск: распаковка модели, ${done / 1048576} МБ")) } } }.getOrDefault(false)
                if (ok) runCatching { c.prefs.edit().putString("model_sha", GgufInspector.sha256(c.llm.file)).apply() }
                refreshModel()
                if (ok) runBenchmark(auto = true)
            }
            // Незавершённая индексация продолжается после перезапуска.
            c.books.books().firstOrNull { !it.fullyIndexed }?.let { resumeIndexing(it.id, it.title) }
        }
    }

    private fun loadPrefs() {
        val p = c.prefs
        _ui.update { it.copy(prefs = Prefs(p.getBoolean("detail", false), p.getBoolean("economy", false), p.getBoolean("suggestions", true), p.getInt("threads", 4), p.getFloat("font", 1f), p.getBoolean("big_only", false), p.getBoolean("ahead", true), p.getInt("length", 1))) }
    }

    fun setPrefs(f: (Prefs) -> Prefs) {
        val n = f(_ui.value.prefs)
        val threadsChanged = n.threads != _ui.value.prefs.threads || n.bigOnly != _ui.value.prefs.bigOnly
        c.prefs.edit().putBoolean("detail", n.detail).putBoolean("economy", n.economy).putBoolean("suggestions", n.suggestions).putInt("threads", n.threads).putFloat("font", n.fontScale).putBoolean("big_only", n.bigOnly).putBoolean("ahead", n.ahead).putInt("length", n.length).apply()
        _ui.update { it.copy(prefs = n) }
        if (threadsChanged) { stopBackground(); viewModelScope.launch(llmThread) { c.llm.unload(); c.prepLlm.unload() } }
    }

    /** Чего ещё не хватает до финала книги-игры (для списка целей). */
    fun finaleNeeds(s: ru.livebook.core.model.GameState): List<String> = runCatching { ru.livebook.core.game.GamebookEngine.finaleNeeds(s, c.books) }.getOrDefault(emptyList())

    private fun settings(): GameSettings = _ui.value.prefs.let { GameSettings(detail = it.detail, economy = it.economy, suggestions = it.suggestions, ahead = it.ahead, length = it.length) }
    /** Остановить фоновую работу модели (страницы наперёд, прогрев), чтобы следующая задача не ждала. */
    private fun stopBackground() { c.game.interruptBackground(null); c.llm.cancel() }
    fun message(text: String) = _ui.update { it.copy(message = text) }
    fun clearMessage() = _ui.update { it.copy(message = "") }
    fun go(screen: Screen) { if (screen != Screen.GAME) { c.narrator.queue.stop(); stopBackground() }; _ui.update { it.copy(screen = screen) }; if (screen == Screen.LIBRARY) refreshLibrary(); if (screen == Screen.SETTINGS) { c.narrator.refresh(); _ui.update { it.copy(bench = c.bench.history(8)) } } }

    fun refreshLibrary() = viewModelScope.launch(Dispatchers.IO) {
        val books = c.books.books(); val games = c.saves.games()
        _ui.update { it.copy(books = books, games = games) }
    }

    // ---------- модель ----------
    private fun refreshModel() {
        val info = c.llm.info()
        val verified = c.prefs.getString("model_sha", "").orEmpty() in GgufInspector.KNOWN
        _ui.update {
            it.copy(model = if (info == null) ModelUi() else ModelUi(true, "${info.name.ifEmpty { "Модель" }} · ${info.quant} · ${info.sizeBytes / 1048576} МБ" + if (verified) " · проверена" else " · контрольная сумма не из списка проверенных", verified = verified))
        }
        val pi = c.prepLlm.info()
        val pv = c.prefs.getString("prep_sha", "").orEmpty() in GgufInspector.KNOWN
        _ui.update { it.copy(prepModel = if (pi == null) ModelUi() else ModelUi(true, "${pi.name.ifEmpty { "Модель" }} · ${pi.quant} · ${pi.sizeBytes / 1048576} МБ" + if (pv) " · проверена" else " · контрольная сумма не из списка проверенных", verified = pv)) }
    }

    /** Модель для подготовки квеста: большая и медленная, в игре не используется. */
    fun installPrepModel(uri: Uri) = viewModelScope.launch(Dispatchers.IO) {
        _ui.update { it.copy(prepModel = it.prepModel.copy(busy = true, error = "", progress = 0f, label = "Копирование модели…")) }
        try {
            val (info, sha) = c.prepLlm.install(uri) { done, total -> _ui.update { it.copy(prepModel = it.prepModel.copy(busy = true, progress = if (total > 0) done.toFloat() / total else -1f, label = "Копирование: ${done / 1048576} МБ")) } }
            c.prefs.edit().putString("prep_sha", sha).apply()
            refreshModel()
            message("Модель для подготовки установлена: ${info.name} (${info.quant}). Она будет писать квест при «Подготовить квест заранее».")
        } catch (t: Throwable) {
            refreshModel()
            _ui.update { it.copy(prepModel = it.prepModel.copy(busy = false, error = t.message ?: "Не удалось установить модель.")) }
        }
    }
    fun removePrepModel() = viewModelScope.launch(llmThread) { c.prepLlm.remove(); c.prefs.edit().remove("prep_sha").apply(); refreshModel() }

    fun installModel(uri: Uri) = viewModelScope.launch(Dispatchers.IO) {
        _ui.update { it.copy(model = it.model.copy(busy = true, error = "", progress = 0f, label = "Копирование модели…")) }
        try {
            val (info, sha) = c.llm.install(uri) { done, total -> _ui.update { it.copy(model = it.model.copy(busy = true, progress = if (total > 0) done.toFloat() / total else -1f, label = "Копирование: ${done / 1048576} МБ")) } }
            c.prefs.edit().putString("model_sha", sha).apply()
            refreshModel()
            message("Модель установлена: ${info.name} (${info.quant}). Запускаю замер скорости.")
            runBenchmark(auto = true)
        } catch (t: Throwable) {
            refreshModel()
            _ui.update { it.copy(model = it.model.copy(busy = false, error = t.message ?: "Не удалось установить модель.")) }
        }
    }

    fun removeModel() = viewModelScope.launch(llmThread) { c.llm.remove(); c.prefs.edit().remove("model_sha").apply(); refreshModel() }

    /** Замер скорости на этом устройстве; при первом запуске сам выбирает число потоков. */
    fun runBenchmark(auto: Boolean = false) = viewModelScope.launch(llmThread) {
        if (c.llm.busy) return@launch
        val llm = c.llm.get() ?: run { message("Модель не загружена: ${c.llm.lastError.ifEmpty { "файл не установлен" }}"); return@launch }
        c.llm.busy = true
        try {
            val cores = Runtime.getRuntime().availableProcessors()
            val big = runCatching { ru.livebook.core.llm.LlamaLlm.bigCoreCount() }.getOrDefault(0)
            // Варианты: только быстрые ядра (если процессор их выделяет) и разное число потоков на всех ядрах.
            val options = if (!auto) listOf(_ui.value.prefs.threads to _ui.value.prefs.bigOnly)
                else (listOfNotNull(if (big in 2 until cores) big to true else null) + listOf(2, 4, 6).filter { it <= cores }.map { it to false }).distinct()
            var best: BenchResult? = null
            for ((th, bo) in options) {
                _ui.update { it.copy(benchRunning = "Замер скорости: $th потока(ов)" + (if (bo) ", быстрые ядра" else "") + "…") }
                val r = c.bench.run(llm, th, bo)
                c.bench.save(r, "${Build.MANUFACTURER} ${Build.MODEL}", memoryMb(), if (auto) "авто" else "вручную")
                if (best == null || r.tokPerSec > best.tokPerSec * 1.05) best = r
            }
            best?.let { b ->
                llm.configureThreads(b.threads, b.bigOnly)
                if (auto) { c.prefs.edit().putInt("threads", b.threads).putBoolean("big_only", b.bigOnly).putBoolean("economy", b.estimateTurnSeconds() > 20.0).apply(); loadPrefs() }
                message("Скорость: ${"%.1f".format(b.tokPerSec)} токенов/с, ${b.threads} потока(ов)" + (if (b.bigOnly) " на быстрых ядрах" else "") + ". Короткий ход — примерно ${"%.0f".format(b.estimateTurnSeconds())} с." + if (auto && b.estimateTurnSeconds() > 20.0) " Это медленно, включён экономичный режим." else "")
            }
        } catch (t: Throwable) {
            message("Замер не удался: ${t.message}")
        } finally {
            c.llm.busy = false
            _ui.update { it.copy(benchRunning = "", bench = c.bench.history(8)) }
        }
    }

    /** Оперативная память телефона в ГБ (только настоящая: «расширенная» память на накопителе сюда не входит и модели не помогает). */
    fun ramGb(): Double = runCatching {
        val am = getApplication<Application>().getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }.totalMem / 1e9
    }.getOrDefault(0.0)

    /** Какую модель ставить на этот телефон — по объёму памяти. Скорость покажет только замер. */
    fun modelAdvice(): String {
        val gb = ramGb()
        val n = Math.round(gb)
        return when {
            gb <= 0.0 -> "Советуем основную модель Qwen3.5-2B Q4_K_M (1,3 ГБ). Если замер покажет, что страница пишется слишком долго, — Qwen3-1.7B или Qwen3-0.6B."
            gb >= 6.5 -> "На этом телефоне около $n ГБ памяти. Советуем основную модель Qwen3.5-2B Q4_K_M (1,3 ГБ), а для подготовки квеста — Qwen3-4B-Instruct-2507 Q4_0 (2,4 ГБ). Если замер покажет, что страница пишется дольше минуты, поставьте Qwen3-1.7B."
            gb >= 4.5 -> "На этом телефоне около $n ГБ памяти. Подойдёт Qwen3.5-2B Q4_K_M или Qwen3-1.7B. Модель 4B для подготовки может не поместиться."
            gb >= 2.8 -> "На этом телефоне около $n ГБ памяти. Советуем Qwen3-1.7B Q4_K_M, а если будет тесно — Qwen3-0.6B. Модель 4B не поместится."
            else -> "На этом телефоне около $n ГБ памяти. Подойдёт только Qwen3-0.6B Q4_K_M (400 МБ)."
        }
    }

    fun memoryMb(): Double {
        val am = getApplication<Application>().getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val pss = runCatching { am.getProcessMemoryInfo(intArrayOf(android.os.Process.myPid()))[0].totalPss / 1024.0 }.getOrDefault(0.0)
        return if (pss > 0) pss else Debug.getNativeHeapAllocatedSize() / 1048576.0
    }

    // ---------- книги ----------
    private fun fileName(uri: Uri): String {
        val cr = getApplication<Application>().contentResolver
        runCatching { cr.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cur -> if (cur.moveToFirst()) return cur.getString(0) ?: "" } }
        return uri.lastPathSegment ?: "book"
    }

    fun importBook(uri: Uri, charset: String? = null) {
        if (_ui.value.importing != null) { message("Сначала дождись окончания текущего разбора."); return }
        cancelImport.set(false)
        importJob = viewModelScope.launch(Dispatchers.IO) {
            val name = fileName(uri)
            _ui.update { it.copy(importing = ImportUi("Чтение файла «$name»…"), pendingCharset = null) }
            try {
                val cr = getApplication<Application>().contentResolver
                val size = runCatching { cr.openAssetFileDescriptor(uri, "r")?.use { it.length } }.getOrNull() ?: 0L
                if (size > BookImporter.MAX_BYTES) throw BookImportException("Файл слишком большой (больше 80 МБ).")
                val bytes = cr.openInputStream(uri)?.use { it.readBytes() } ?: throw BookImportException("Не удалось открыть файл.")
                val book = BookImporter.import(name, bytes, charset, c.pdf)
                val id = c.books.addBook(book)
                resumeIndexing(id, book.title)
            } catch (e: BookImportException) {
                // Нечитаемый текст в TXT — предлагаем выбрать кодировку вручную.
                val askCharset = charset == null && name.lowercase().let { it.endsWith(".txt") || !it.contains('.') } && e.userMessage.contains("кодировк")
                _ui.update { it.copy(importing = null, pendingCharset = if (askCharset) uri else null, message = e.userMessage) }
            } catch (t: Throwable) {
                _ui.update { it.copy(importing = null, message = "Не удалось добавить книгу: ${t.message ?: "неизвестная ошибка"}") }
            }
        }
    }

    private fun resumeIndexing(id: String, title: String) {
        _ui.update { it.copy(importing = ImportUi("Разбор книги «$title»", bookId = id)) }
        val done = c.books.indexBook(id, isCancelled = { cancelImport.get() }) { d, t -> _ui.update { it.copy(importing = ImportUi("Разбор книги «$title»", d, t, id)) } }
        _ui.update { it.copy(importing = null, message = if (done) "Книга «$title» разобрана." else "Разбор приостановлен. Играть можно по уже разобранным главам; продолжить — на странице книги.") }
        refreshLibrary()
        if (_ui.value.book?.id == id) openBook(id)
    }

    fun cancelImport() { cancelImport.set(true) }
    fun continueIndexing(id: String) { if (_ui.value.importing != null) return; cancelImport.set(false); viewModelScope.launch(Dispatchers.IO) { resumeIndexing(id, c.books.book(id)?.title.orEmpty()) } }
    fun dismissCharset() = _ui.update { it.copy(pendingCharset = null) }

    fun openBook(id: String) = viewModelScope.launch(Dispatchers.IO) {
        val b = c.books.book(id) ?: return@launch
        val e = c.books.entities(id); val g = c.saves.games()
        _ui.update { it.copy(screen = Screen.BOOK, book = b, entities = e, games = g, pages = c.books.pageCount(id)) }
    }

    /**
     * Подготовить квест заранее: модель пишет все страницы, до которых доходят пробные прохождения.
     * После этого игра идёт без ожидания — выбор просто открывает готовую страницу.
     */
    fun prepareQuest(bookId: String, hero: String, role: String, mode: String, bookHero: Boolean) {
        stopBackground()
        prepareQuestJob(bookId, hero, role, mode, bookHero)
    }
    private fun prepareQuestJob(bookId: String, hero: String, role: String, mode: String, bookHero: Boolean) = viewModelScope.launch(llmThread) {
        if (c.llm.busy) return@launch
        // Есть большая модель для подготовки — пишет она; основную на это время выгружаем, чтобы хватило памяти.
        val big = if (c.prepLlm.installed()) { c.llm.unload(); c.prepLlm.get() } else null
        if (big == null && c.llm.get() == null) { message(if (c.prepLlm.installed()) "Модель для подготовки не загрузилась: ${c.prepLlm.lastError}" else "Сначала установи модель в настройках."); return@launch }
        c.llm.busy = true; c.prepLlm.busy = true; cancelRefine.set(false)
        _ui.update { it.copy(preparing = if (big != null) "Пишу страницы квеста большой моделью…" else "Пишу страницы квеста…") }
        try {
            val n = c.game.prepareQuest(bookId, hero, role, mode, bookHero, settings(), isCancelled = { cancelRefine.get() }, prepModel = big) { pages, run ->
                _ui.update { it.copy(pages = pages, preparing = "Пишу страницы квеста: готово $pages, пробное прохождение $run") }
            }
            message(if (cancelRefine.get()) "Подготовка остановлена. Написанные страницы сохранены, остальные допишутся по ходу игры." else "Квест готов: новых страниц $n, всего ${c.books.pageCount(bookId)}. Редкие ответвления допишутся по ходу игры.")
        } catch (t: Throwable) { message("Подготовка прервалась: ${t.message}") } finally {
            c.llm.busy = false; c.prepLlm.busy = false
            if (big != null) c.prepLlm.unload()
            _ui.update { it.copy(preparing = "", pages = c.books.pageCount(bookId), games = c.saves.games()) }
        }
    }
    fun clearPages(bookId: String) = viewModelScope.launch(Dispatchers.IO) { c.books.clearPages(bookId); _ui.update { it.copy(pages = 0) } }

    fun deleteBook(id: String) = viewModelScope.launch(Dispatchers.IO) { c.books.deleteBook(id); _ui.update { it.copy(screen = Screen.LIBRARY, book = null) }; refreshLibrary() }

    fun refineBook(id: String) { stopBackground(); refineBookJob(id) }
    private fun refineBookJob(id: String) = viewModelScope.launch(llmThread) {
        if (c.llm.busy) return@launch
        if (c.llm.get() == null) { message("Сначала установи модель в настройках."); return@launch }
        c.llm.busy = true; cancelRefine.set(false)
        try {
            val n = c.refiner.refine(id, 24, { cancelRefine.get() }) { d, t -> _ui.update { it.copy(refine = d to t) } }
            message(if (n == 0) "Все карточки уже уточнены." else "Уточнено карточек: $n.")
        } finally { c.llm.busy = false; _ui.update { it.copy(refine = null) }; openBook(id) }
    }
    fun cancelRefine() { cancelRefine.set(true); c.llm.cancel(); c.prepLlm.cancel() }

    // ---------- игра ----------
    fun newGame(bookId: String, hero: String, role: String, mode: String, bookHero: Boolean, gamebook: Boolean = true) = viewModelScope.launch(Dispatchers.IO) {
        if (!c.llm.installed()) { message("Сначала установи модель: «Настройки» → «Установить модель из файла»."); return@launch }
        val id = c.game.newGame(bookId, hero, role, mode, bookHero, gamebook, length = _ui.value.prefs.length)
        openGame(id, opening = true)
    }

    fun openGame(id: String, opening: Boolean = false) = viewModelScope.launch(Dispatchers.IO) {
        stopBackground()
        val info = c.saves.game(id) ?: return@launch
        val state = c.saves.state(id) ?: return@launch
        val feed = ArrayList<FeedItem>()
        for (t in c.saves.turns(id, 60)) {
            if (state.gamebook != null) {
                // Книга-игра: заголовок параграфа с номером, текст и строка с бросками кубиков.
                feed += FeedItem("para", t.action)
                feed += FeedItem("narrator", t.narrative, t.events.filter { it.type == "note" }.joinToString(" ") { it.name })
                continue
            }
            if (t.n > 1 || !t.action.startsWith("осматриваюсь вокруг")) feed += FeedItem("hero", t.action)
            feed += FeedItem(if (t.kind == "fallback") "notice" else "narrator", t.narrative, t.events.joinToString(" · ") { it.describe() })
        }
        c.narrator.queue.clear()
        _ui.update { it.copy(screen = Screen.GAME, game = GameUi(id, info.title, state, feed, suggestions = state.suggestions, slots = c.saves.slots(id).filter { s -> s.slot > 0 }, canUndo = c.saves.slots(id).any { s -> s.slot == 0 })) }
        if (opening) runTurn(id, null) else between(id)
    }

    fun deleteGame(id: String) = viewModelScope.launch(Dispatchers.IO) { c.saves.deleteGame(id); refreshLibrary(); _ui.value.book?.let { openBook(it.id) } }

    fun send(text: String) {
        val g = _ui.value.game ?: return
        val action = text.trim()
        if (action.isEmpty() || g.busy) return
        stopBackground()   // прерываем фоновый прогрев, если он ещё идёт
        runTurn(g.id, action)
    }

    /**
     * Пока игрок читает сцену: сводка сюжета (раз в шесть ходов), в книге-игре — страницы за кнопками выбора,
     * и прогрев начала следующего промпта. Всё это бросается, как только игрок что-то выбрал.
     */
    private fun between(gameId: String) {
        if (!c.llm.installed()) return
        val my = c.game.epoch.get()
        viewModelScope.launch(llmThread) { runCatching { if (_ui.value.game?.id == gameId && !c.llm.busy && c.game.epoch.get() == my) c.game.betweenTurns(gameId, settings(), my) } }
    }

    /** Выбор варианта в книге-игре. */
    fun choose(choiceId: String) {
        val g = _ui.value.game ?: return
        if (g.busy || g.state.gamebook == null) return
        // Если фон уже пишет как раз эту страницу, он её допишет, а текст сразу пойдёт на экран.
        val watcher = object : TurnListener { override fun onText(visible: String) = _ui.update { s -> s.game?.let { s.copy(game = it.copy(streaming = visible, status = "")) } ?: s } }
        c.game.interruptBackground(choiceId, watcher)
        runTurn(g.id, null, choiceId)
    }

    private fun runTurn(gameId: String, action: String?, choiceId: String? = null) {
        val book = _ui.value.game?.state?.gamebook
        val label = if (book != null) (book.choices.firstOrNull { it.id == choiceId }?.label ?: "Начало") else null
        _ui.update { s -> s.game?.let { g -> s.copy(game = g.copy(busy = true, streaming = "", status = "", feed = if (label != null) g.feed + FeedItem("para", "Ваш выбор: $label") else if (action != null) g.feed + FeedItem("hero", action) else g.feed)) } ?: s }
        c.narrator.queue.clear()
        viewModelScope.launch(llmThread) {
            c.llm.busy = true
            c.game.watcher = null; c.game.chosen = null
            val listener = object : TurnListener {
                override fun onStatus(status: String) = _ui.update { s -> s.game?.let { s.copy(game = it.copy(status = status)) } ?: s }
                override fun onText(visible: String) = _ui.update { s -> s.game?.let { s.copy(game = it.copy(streaming = visible, status = "")) } ?: s }
                // Озвучка начинается с первых готовых предложений, не дожидаясь конца ответа.
                override fun onSentence(sentence: String) { c.narrator.queue.append(sentence, c.narrator.auto && c.narrator.available()) }
            }
            val r: TurnResult = try {
                if (book != null) c.game.gamebookTurn(gameId, choiceId ?: "start", settings(), listener)
                else if (action == null) c.game.opening(gameId, settings(), listener) else c.game.turn(gameId, action, settings(), listener)
            } catch (t: Throwable) {
                TurnResult("error", "", _ui.value.game!!.state, notice = "Ошибка хода: ${t.message}. Сохранение не затронуто.")
            } finally { c.llm.busy = false }
            val add = ArrayList<FeedItem>()
            when (r.kind) {
                // "rules" — раунд боя, описанный правилами без модели: показывается так же, как страница модели.
                "llm", "rules" -> add += if (book != null) FeedItem("narrator", r.narrative, r.notes.joinToString(" ")) else FeedItem("narrator", r.narrative, (r.applied.map { it.describe() } + r.notes).joinToString(" · "))
                "system" -> add += FeedItem("system", r.narrative)
                "fallback" -> { add += if (book != null) FeedItem("narrator", r.narrative, r.notes.joinToString(" ")) else FeedItem("notice", r.narrative); add += FeedItem("notice", r.notice) }
                else -> add += FeedItem("notice", r.notice.ifEmpty { c.llm.lastError.ifEmpty { "Ход не выполнен." } })
            }
            if (r.kind == "system" && c.narrator.auto && c.narrator.available()) c.narrator.queue.setText(Text.splitSentences(r.narrative), true)
            val stats = r.stats?.takeIf { r.kind == "llm" }?.let { "до первого слова ${"%.1f".format(it.ttftMs / 1000)} с · ${"%.1f".format(it.tokensPerSecond)} ток/с · весь ход ${"%.1f".format(it.totalMs / 1000)} с" }.orEmpty()
            val slots = c.saves.slots(gameId)
            // Книга-игра: временный заголовок «Ваш выбор» заменяется постоянным номером страницы.
            val header = if (label != null && r.kind != "error") listOf(FeedItem("para", if (r.page > 0) "Страница ${r.page}. $label" else label)) else emptyList()
            _ui.update { s -> s.game?.takeIf { it.id == gameId }?.let { g ->
                val base = if (label != null && g.feed.lastOrNull()?.kind == "para") g.feed.dropLast(1) else g.feed
                s.copy(game = g.copy(busy = false, streaming = "", status = "", state = r.state, feed = (base + header + add).takeLast(160), suggestions = r.state.suggestions.ifEmpty { g.suggestions },
                    slots = slots.filter { it.slot > 0 }, canUndo = slots.any { it.slot == 0 }, lastStats = stats.ifEmpty { g.lastStats }))
            } ?: s }
            if (r.kind == "llm" || r.kind == "fallback" || r.kind == "rules") between(gameId)
        }
    }

    fun cancelGeneration() { c.llm.cancel() }

    fun undo() = viewModelScope.launch(Dispatchers.IO) {
        val g = _ui.value.game ?: return@launch
        if (g.busy) return@launch
        stopBackground()
        if (c.saves.undoLastTurn(g.id) != null) { openGame(g.id); message("Последний ход отменён. Можно сыграть его иначе.") } else message("Отменять нечего.")
    }

    fun saveSlot(slot: Int) = viewModelScope.launch(Dispatchers.IO) {
        val g = _ui.value.game ?: return@launch
        c.saves.saveSlot(g.id, slot, "Ход ${g.state.timeTick}, ${g.state.location}")
        _ui.update { s -> s.copy(game = s.game?.copy(slots = c.saves.slots(g.id).filter { it.slot > 0 }), message = "Сохранено в слот $slot.") }
    }

    fun loadSlot(slot: Int) = viewModelScope.launch(Dispatchers.IO) {
        val g = _ui.value.game ?: return@launch
        if (g.busy) return@launch
        stopBackground()
        if (c.saves.restoreSlot(g.id, slot) != null) { openGame(g.id); message("Загружен слот $slot.") }
    }

    // ---------- встроенный голос ----------
    fun installVoice(uri: Uri) = viewModelScope.launch(Dispatchers.IO) {
        try {
            message("Устанавливаю голос…")
            val name = c.narrator.builtin.install(uri)
            c.narrator.preferBuiltin = true
            c.narrator.refresh(); c.narrator.publish()
            message("Голос «$name» установлен. Он работает без интернета и без системного синтеза речи.")
        } catch (t: Throwable) { c.narrator.publish(); message(t.message ?: "Не удалось установить голос.") }
    }
    fun removeVoice() = viewModelScope.launch(Dispatchers.IO) { c.narrator.builtin.remove(); c.narrator.publish(); c.narrator.refresh() }
    fun useBuiltinVoice(on: Boolean) { c.narrator.preferBuiltin = on }

    // ---------- резервные копии ----------
    fun exportBackup(uri: Uri, includeBooks: Boolean) = viewModelScope.launch(Dispatchers.IO) {
        try {
            getApplication<Application>().contentResolver.openOutputStream(uri)?.use { c.saves.exportBackup(it, c.books, includeBooks) } ?: throw IllegalStateException("не удалось открыть файл")
            message(if (includeBooks) "Копия сохранена вместе с текстами книг." else "Копия сохранений создана (без текстов книг).")
        } catch (t: Throwable) { message("Не удалось сохранить копию: ${t.message}") }
    }

    fun importBackup(uri: Uri) = viewModelScope.launch(Dispatchers.IO) {
        try {
            val (ok, skipped) = getApplication<Application>().contentResolver.openInputStream(uri)?.use { c.saves.importBackup(it, c.books) } ?: throw BackupException("Не удалось открыть файл.")
            message("Восстановлено игр: $ok." + if (skipped > 0) " Пропущено: $skipped — для них нет книги в библиотеке (добавь книгу и повтори)." else "")
            refreshLibrary()
        } catch (e: BackupException) { message(e.message ?: "Ошибка копии.") } catch (t: Throwable) { message("Не удалось восстановить копию: ${t.message}") }
    }

    override fun onCleared() { super.onCleared(); c.narrator.queue.stop() }
}
