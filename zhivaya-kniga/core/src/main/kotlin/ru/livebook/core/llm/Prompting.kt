package ru.livebook.core.llm

import ru.livebook.core.game.GameOrchestrator
import ru.livebook.core.model.GameState
import ru.livebook.core.model.Text

data class GameSettings(
    /** «Подробнее»: 3–5 предложений вместо 1–3. */
    val detail: Boolean = false,
    /** Экономичный режим: меньше контекста и текста. */
    val economy: Boolean = false,
    /** Показывать подсказки действий (их строят правила, модель на них время не тратит). */
    val suggestions: Boolean = true,
    val temp: Float = 0.45f,
    val seed: Int = -1,
    /** Профиль маленькой модели: примеры в промпте, без карточек персонажей, сильнее штраф за повтор. */
    val small: Boolean = false,
    /** Книга-игра: параграфы на «вы», результат выбора и кубиков уже решён правилами. */
    val gamebook: Boolean = false,
    /** Развёрнутая страница книги-игры: событие подробно, 4–6 предложений. Страницы пишутся один раз, поэтому скорость не важна. */
    val rich: Boolean = false,
    /** Подготовка квеста заранее: страницы ещё длиннее (7–10 предложений) и с бо́льшим куском книги в запросе. */
    val prep: Boolean = false,
    /** Писать страницы за кнопками, пока игрок читает. */
    val ahead: Boolean = true,
    /** Страница после стычки (противник повержен, ушёл или гибель): 3–4 предложения. Пока опасность не позади, страницы пишутся правилами, без модели. */
    val fight: Boolean = false,
    /** Длина новых приключений книги-игры: 0 — короткое, 1 — обычное, 2 — длинное. */
    val length: Int = 1,
) {
    val maxTokens: Int get() = when { economy -> 50; rich && prep -> if (detail) 640 else 560; rich -> if (detail) 340 else 260; detail -> 170; fight -> 190; else -> 84 }
    val loreChars: Int get() = when { economy -> 220; rich && prep -> 1600; rich -> 760; detail -> 520; else -> 420 }
    /** Сколько предложений в странице: от и до. */
    val sentences: Pair<Int, Int> get() = when { economy -> 1 to 2; rich && prep -> if (detail) 8 to 12 else 7 to 10; rich -> if (detail) 5 to 8 else 4 to 6; detail -> 3 to 5; fight -> 3 to 4; else -> 2 to 2 }
    val historyTurns: Int get() = if (economy) 2 else 3
}

object GrammarBuilder {
    private fun lit(s: String): String = "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ") + "\""

    /** GBNF-грамматика сцены: только русский текст из 1–N предложений. Изменения мира модель не пишет — их выводит движок правил. */
    fun build(near: List<String>, settings: GameSettings, enemy: String = ""): String {
        val (minS, maxS) = settings.sentences
        val sb = StringBuilder("root ::= first")
        repeat(minS - 1) { sb.append(" \" \" sent") }
        repeat(maxS - minS) { sb.append(" (\" \" sent)?") }
        sb.append("\n")
        // После начала фразы идёт строчная буква: не «Ты — Мира…», а сразу действие.
        // Первая фраза начинается с того, кто рядом, или с героя и мира вокруг — так в сцену не попадают чужие имена.
        val starts = if (settings.gamebook && enemy.isNotEmpty()) listOf(enemy.replaceFirstChar { it.uppercase() } + " ", "Вы ", "Ваш ", "Противник ", "Удар ")
            else if (settings.gamebook) near.map { "$it " } + listOf("Вы ", "Вам ", "Вас ", "Вокруг ", "В ", "На ", "У ", "За ", "Перед вами ", "Впереди ", "Здесь ", "Тишин")
            else near.map { "$it " } + listOf("Ты ", "Тебе ", "Тебя ", "Вокруг ", "В ", "На ", "У ", "За ", "Перед тобой ", "Впереди ", "Здесь ", "Тишин")
        sb.append("first ::= (" + starts.joinToString(" | ") { lit(it) } + ") [а-яё] ch+ [.!?…] \"»\"?\n")
        sb.append("sent ::= [А-ЯЁ«—] ch+ [.!?…] \"»\"?\n")
        // Заглавная буква допустима только в начале слова (имена): служебные слова из одних заглавных в сцену не попадут.
        sb.append("ch ::= [а-яё0-9 ,;«»—-] | [А-ЯЁ] [а-яё]\n")
        return sb.toString()
    }

    /** Грамматика описания: первая фраза начинается одним из [starts], всего от [min] до [max] предложений. */
    fun description(starts: List<String>, min: Int, max: Int): String {
        val sb = StringBuilder("root ::= first")
        repeat(min - 1) { sb.append(" \" \" sent") }
        repeat(max - min) { sb.append(" (\" \" sent)?") }
        sb.append("\n")
        sb.append("first ::= (" + starts.joinToString(" | ") { lit(it) } + ") [а-яё] ch+ [.!?…] \"»\"?\n")
        sb.append("sent ::= [А-ЯЁ«—] ch+ [.!?…] \"»\"?\n")
        sb.append("ch ::= [а-яё0-9 ,;«»—-] | [А-ЯЁ] [а-яё]\n")
        return sb.toString()
    }
}

object PromptBuilder {
    private const val THINK = "<think>\n\n</think>\n\n"
    private fun gamebookSystem(settings: GameSettings, storyMode: String): String {
        val len = when {
            settings.economy -> "1-2 коротких предложения"
            settings.rich -> "${settings.sentences.first}-${settings.sentences.second} предложений. Само место читатель уже видел: напомни его одной-двумя подробностями (свет, звук, запах), а потом подробно расскажи, что произошло: что вы делаете, что замечаете, что говорят персонажи и чем всё кончилось"
            settings.detail -> "4-5 предложений"
            settings.fight -> "3-4 предложения о том, что было сразу после стычки: что стало с противником, что вы чувствуете и замечаете"
            else -> "2 коротких предложения"
        }
        val mode = if (storyMode == "canon") "Держись фактов книги и характеров её персонажей." else "История может пойти иначе, чем в книге, но мир и характеры остаются прежними."
        return "<|im_start|>system\nТы пишешь параграфы книги-игры по мотивам книги. Игрок уже сделал выбор, а правила и кубики уже решили, чем он кончился: это сказано в строке «Важно». " +
            "Опиши, как это произошло: $len, по-русски, читателю говори «вы», героя по имени не называй. Не меняй исход: если сказано, что герой ранен, победил или нашёл вещь — так и пиши, ничего не добавляя от себя. " +
            "Персонажи говорят прямой речью в кавычках «». Вещи, оружие и обычаи — только такие, какие бывают в мире книги. Не пиши от первого лица, не предлагай вариантов и не задавай вопросов читателю. Не повторяй прежние фразы. $mode /no_think<|im_end|>\n" +
            if (!settings.small) "" else if (settings.rich)
            "<|im_start|>user\nМесто: кузница. Рядом: Гордей. Герой: Лука, путник.\nВажно: Вы находите здесь: старый нож.\nВыбор читателя: тщательно обыскать это место<|im_end|>\n" +
            "<|im_start|>assistant\n$THINK" + RICH_A + "<|im_end|>\n" +
            "<|im_start|>user\nМесто: лесная тропа. Рядом: никого. Герой: Лука, путник.\nВажно: Здесь вас поджидает опасность: волк. Схватка вот-вот начнётся; что делать — решать вам.\nВыбор читателя: отправиться в место: лесная тропа<|im_end|>\n" +
            "<|im_start|>assistant\n$THINK" + RICH_B + "<|im_end|>\n"
            else
            "<|im_start|>user\nМесто: кузница. Рядом: Гордей. Герой: Лука, путник.\nВажно: Вы находите здесь: старый нож.\nВыбор читателя: тщательно обыскать это место<|im_end|>\n" +
            "<|im_start|>assistant\n$THINK" + "Вы шарите рукой под верстаком и нащупываете холодную рукоять. Это старый нож, забытый кем-то из прежних хозяев.<|im_end|>\n" +
            "<|im_start|>user\nМесто: лесная тропа. Рядом: никого. Герой: Лука, путник.\nВажно: Вы побеждаете: волк повержен.\nВыбор читателя: ударить: старый нож, противник — волк<|im_end|>\n" +
            "<|im_start|>assistant\n$THINK" + "Волк отползает в кусты и затихает. Вы переводите дух и вытираете нож о мокрую траву.<|im_end|>\n"
    }

    private const val RICH_A = "В кузнице темно и жарко, угли в горне едва тлеют и бросают на стены красные пятна. Пахнет окалиной и старым маслом, на крюках висят клещи и недокованные подковы. Вы обходите наковальню и шарите рукой под верстаком, среди стружки и ржавых гвоздей. Пальцы нащупывают холодную рукоять. Это старый нож, забытый кем-то из прежних хозяев."
    private const val RICH_B = "Вы выходите на лесную тропу, узкую и сырую, зажатую между чёрными елями. Сквозь ветви едва пробивается серый свет, под ногами чавкает прелая хвоя, и где-то далеко стучит дятел. Потом стук обрывается, и становится слишком тихо. Из-за поваленного ствола поднимается волк, худой, со свалявшейся шерстью на загривке. Он скалит жёлтые клыки и идёт прямо на вас."

    const val GAMEBOOK_EXAMPLES = RICH_A + " " + RICH_B + " " + "Вы шарите рукой под верстаком и нащупываете холодную рукоять. Это старый нож, забытый кем-то из прежних хозяев. Волк отползает в кусты и затихает. Вы переводите дух и вытираете нож о мокрую траву."

    fun system(settings: GameSettings, storyMode: String): String {
        if (settings.gamebook) return gamebookSystem(settings, storyMode)
        val len = when { settings.economy -> "1-2 коротких предложения"; settings.detail -> "4-5 предложений"; else -> "2 коротких предложения" }
        val mode = if (storyMode == "canon") "Держись фактов книги и характеров её персонажей." else "История может пойти иначе, чем в книге, но мир и характеры остаются прежними."
        return "<|im_start|>system\nТы — рассказчик текстовой игры по книге. Игрок пишет действие героя. Ты пишешь, что произошло дальше: ответ персонажа, реакцию мира. " +
            "Пиши по-русски, $len, герою говори «ты». Персонажи отвечают прямой речью в кавычках «» и говорят по-разному, согласно своему характеру. Не повторяй слова игрока. " +
            "Не пересказывай книгу, придумывай новую сцену. У героя есть только вещи из списка. Если указан «Поворот», обязательно вплети его в сцену. $mode /no_think<|im_end|>\n" +
            // Маленькой модели нужны образцы формы ответа; большой они только мешают (она начинает их копировать).
            if (!settings.small) "" else
            "<|im_start|>user\nМесто: кузница. Рядом: Гордей. Герой: Лука, путник; здоровье 10 из 10, монеты 5, вещи: фляга.\nДействие героя: плачу две монеты и забираю нож<|im_end|>\n" +
            "<|im_start|>assistant\n$THINK" + "Гордей пересчитывает монеты и протягивает тебе нож рукоятью вперёд. «Береги его, лезвие острое», — бросает он.<|im_end|>\n" +
            "<|im_start|>user\nМесто: кузница. Рядом: Гордей. Герой: Лука, путник; здоровье 10 из 10, монеты 3, вещи: фляга, нож.\nДействие героя: спрашиваю кузнеца, далеко ли до города<|im_end|>\n" +
            "<|im_start|>assistant\n$THINK" + "Гордей кивает в сторону холмов и щурится на солнце. «К вечеру дойдёшь, если не свернёшь в лес», — говорит он.<|im_end|>\n"
    }

    /** Тексты примеров: их слова штрафуются при генерации, а ответ, похожий на пример, считается негодным. */
    const val EXAMPLES = "Гордей пересчитывает монеты и протягивает тебе нож рукоятью вперёд. Береги его, лезвие острое, — бросает он. Гордей кивает в сторону холмов и щурится на солнце. К вечеру дойдёшь, если не свернёшь в лес, — говорит он."

    fun situation(state: GameState): String {
        val near = state.nearbyNpcs().map { it.name }
        val items = if (state.inventory.isEmpty()) "вещей нет" else "вещи: " + state.inventory.joinToString(", ") { if (it.qty > 1) "${it.name} (${it.qty})" else it.name }
        val role = if (state.hero.role.isBlank()) "" else ", ${state.hero.role}"
        // В книге-игре герой — это сам читатель («вы»): так модель не выводит его отдельным персонажем в третьем лице.
        val who = if (state.gamebook != null) "Герой — это вы (${state.hero.name}$role)" else "Герой: ${state.hero.name}$role"
        // В книге-игре нет очков здоровья: есть раны.
        val health = state.gamebook?.let { "вы " + when (it.wounds) { 0 -> "целы"; 1 -> "ранены"; else -> "тяжело ранены" } } ?: "здоровье ${state.hero.hp} из ${state.hero.maxHp}"
        return "Место: ${state.location}. Рядом: ${if (near.isEmpty()) "никого" else near.joinToString(", ")}. $who; $health, монеты ${state.hero.gold}, $items."
    }

    /** Карточки тех, кто рядом: кто это по книге и как относится к герою. */
    private fun npcCards(state: GameState, small: Boolean): String {
        val sb = StringBuilder()
        if (small) return ""   // маленькая модель переписывает карточку дословно вместо сцены
        for (npc in state.nearbyNpcs().take(2)) {
            val who = Text.splitSentences(npc.note).firstOrNull()?.trim()?.trimEnd('.', '…').orEmpty()
            sb.append("О персонаже ").append(npc.name).append(": ")
            if (who.isNotEmpty()) sb.append(if (who.length <= 150) who else who.take(150).substringBeforeLast(' ')).append(". ")
            sb.append("К герою ").append(GameOrchestrator.relationWord(npc.relation)).append(".\n")
        }
        return sb.toString()
    }

    /**
     * Неизменная между ходами часть блока: лор сцены, карточки персонажей, состояние героя, цель, сводка сюжета.
     * Она стоит первой, чтобы оставаться в KV-кеше модели; её же можно обработать заранее («прогрев»).
     */
    fun stablePart(state: GameState, bookTitle: String, sceneLore: List<String>, loreChars: Int, small: Boolean = false): String {
        val sb = StringBuilder()
        val scene = clipLore(sceneLore, loreChars * 6 / 10)
        if (scene.isNotEmpty()) sb.append("Книга «").append(bookTitle).append("»: ").append(scene).append('\n')
        sb.append(npcCards(state, small))
        sb.append(situation(state)).append('\n')
        val quest = state.quests.firstOrNull { it.status == "active" }
        if (quest != null) sb.append("Цель героя: ").append(quest.title).append(".\n")
        val dead = state.characters.filter { !it.alive }.map { it.name }
        if (dead.isNotEmpty()) sb.append("Мертвы: ").append(dead.take(4).joinToString(", ")).append(".\n")
        if (state.summary.isNotEmpty()) sb.append("Сюжет до этого: ").append(state.summary.takeLast(2).joinToString(" ")).append('\n')
        return sb.toString()
    }

    fun prefix(state: GameState, bookTitle: String, sceneLore: List<String>, settings: GameSettings): String =
        system(settings, state.storyMode) + "<|im_start|>user\n" + stablePart(state, bookTitle, sceneLore, settings.loreChars, settings.small)

    fun build(state: GameState, bookTitle: String, sceneLore: List<String>, actionLore: List<String>, constraints: List<String>, beat: String, action: String,
              settings: GameSettings, historyTurns: Int = settings.historyTurns, loreChars: Int = settings.loreChars, placeNote: String = "", foeNote: String = ""): String {
        val sb = StringBuilder(system(settings, state.storyMode))
        sb.append("<|im_start|>user\n").append(stablePart(state, bookTitle, sceneLore, loreChars, settings.small))
        val recent = state.history.takeLast(historyTurns)
        if (recent.isNotEmpty()) {
            sb.append("Раньше было так. ")
            // Маленькой модели прошлые сцены не показываем: она начинает переписывать их дословно. Ей хватает действий героя.
            recent.forEach { t -> sb.append(if (settings.gamebook) "Выбор: " else "Ты: ").append(cleanAction(t.action).take(70).trimEnd('.', '!', '?')).append(". "); if (!settings.small && !settings.gamebook) sb.append("В ответ: ").append(brief(t.reply)).append(' ') }
            sb.setLength(sb.length - 1); sb.append('\n')
        }
        if (placeNote.isNotEmpty()) sb.append("Как выглядит это место (читатель это уже прочёл — не повторяй эти фразы, только упомяни одну подробность): ").append(placeNote).append('\n')
        if (foeNote.isNotEmpty()) sb.append("Как выглядит противник (читатель это уже прочёл — не повторяй, опиши только то, что случилось сейчас): ").append(foeNote).append('\n')
        val extra = clipLore(actionLore.filter { it !in sceneLore }, loreChars * 4 / 10)
        if (extra.isNotEmpty()) sb.append("Ещё из книги: ").append(extra).append('\n')
        if (constraints.isNotEmpty()) sb.append("Важно: ").append(constraints.joinToString(" ")).append('\n')
        if (beat.isNotEmpty()) sb.append(if (settings.gamebook) "Упомяни своими словами: " else "Поворот: ").append(if (settings.gamebook) beat.removePrefix("в сцене всплывает зацепка — ") else beat).append('\n')
        sb.append(if (settings.gamebook) "Выбор читателя: " else "Действие героя: ").append(cleanAction(action)).append("<|im_end|>\n")
        sb.append("<|im_start|>assistant\n").append(THINK)
        return sb.toString()
    }

    /** Описание места при первом входе: только место, без событий. Пишется один раз на книгу. */
    fun placeDescription(bookTitle: String, place: String, lore: String, small: Boolean): String {
        val n = if (small) "4-5" else "6-8"
        return "<|im_start|>system\nТы пишешь книгу-игру по мотивам книги. Читатель впервые попадает в место, и его нужно описать так, чтобы он его увидел: " +
            "что перед глазами, какой здесь свет, какие звуки и запахи, какие вещи и следы людей, что настораживает. $n предложений, по-русски, читателю говори «вы». " +
            "Только место: никаких событий, разговоров, нападений и находок — они будут дальше. Подробности бери из отрывков книги, не выдумывай другие названия и вещи, каких нет в мире книги. " +
            "Не пиши от первого лица и не задавай вопросов. /no_think<|im_end|>\n" +
            (if (!small) "" else "<|im_start|>user\nКнига «Пример». Из книги: Кузница стояла у реки, в ней всегда пахло углём.\nМесто: кузница.<|im_end|>\n" +
                "<|im_start|>assistant\n$THINK" + PLACE_EXAMPLE + "<|im_end|>\n") +
            "<|im_start|>user\nКнига «${cleanAction(bookTitle)}». Из книги: ${cleanText(lore).take(2000)}\nМесто: ${cleanAction(place)}.<|im_end|>\n<|im_start|>assistant\n$THINK"
    }

    /** Портрет персонажа при первой встрече: внешность и манера, без событий. */
    fun portrait(bookTitle: String, name: String, lore: String, place: String, small: Boolean, foe: Boolean = false): String =
        "<|im_start|>system\nТы пишешь книгу-игру по мотивам книги. " +
            (if (foe) "Читатель впервые видит противника, с которым сейчас начнётся бой. Опиши его так, чтобы стало страшно: облик, рост, чем он опасен, как движется и какие звуки издаёт. "
             else "Читатель впервые видит персонажа. Опиши его так, чтобы читатель его узнал: внешность, одежда, голос, манера держаться, чем он занят прямо сейчас. ") +
            "3-4 предложения, по-русски, читателю говори «вы». " +
            (if (foe) "Удары и раны не описывай: бой ещё не начался. " else "Он ещё ничего не рассказывает, ничего не происходит. ") +
            "Подробности бери из отрывков книги; одежда, оружие и вещи — только такие, какие бывают в мире книги. Не пиши от первого лица. /no_think<|im_end|>\n" +
            "<|im_start|>user\nКнига «${cleanAction(bookTitle)}». Из книги: ${cleanText(lore).take(1200)}\nПерсонаж: ${cleanAction(name)}. Где: ${cleanAction(place)}.<|im_end|>\n<|im_start|>assistant\n$THINK"

    const val PLACE_EXAMPLE = "Перед вами низкая кузница у самой реки, сложенная из почерневших брёвен. В горне тлеют угли и бросают на стены красные отсветы. Пахнет окалиной, мокрой глиной и речной тиной. На крюках висят клещи и недокованные подковы. У порога натоптано, будто сюда ходят каждый день."

    fun brief(reply: String): String {
        val first = Text.splitSentences(reply).firstOrNull().orEmpty()
        return if (first.length <= 110) first else first.take(110).substringBeforeLast(' ') + "…"
    }

    /** Текст книги без служебных токенов чата (длина не урезается). */
    fun cleanText(s: String): String = s.replace(Regex("<\\|[^|>]*\\|>"), " ").replace(Regex("</?think>"), " ").replace(Regex("\\s+"), " ").trim()

    /** Служебные токены чата из пользовательского ввода и книги вырезаются. */
    fun cleanAction(s: String): String = s.replace(Regex("<\\|[^|>]*\\|>"), " ").replace(Regex("</?think>"), " ").replace(Regex("\\s+"), " ").trim().take(300)

    private fun clipLore(lore: List<String>, maxChars: Int): String {
        val sb = StringBuilder()
        for (chunk in lore) {
            for (s in Text.splitSentences(chunk.replace(Regex("<\\|[^|>]*\\|>"), " ").replace(Regex("\\s+"), " "))) {
                if (sb.length + s.length + 1 > maxChars) return sb.toString().trim()
                sb.append(s).append(' ')
            }
        }
        return sb.toString().trim()
    }
}

data class ParsedTurn(val narrative: String, val valid: Boolean, val problem: String = "")

object ResponseParser {
    /** Видимая часть ответа во время потоковой генерации (служебные хвосты, если модель их всё же выдала, отрезаются). */
    fun visible(raw: String): String {
        var t = raw
        for (mark in listOf("ИТОГ", "ДАЛЬШЕ", "<|")) { val i = t.indexOf(mark); if (i >= 0) t = t.substring(0, i) }
        return t.trimEnd()
    }

    fun parse(raw: String, action: String): ParsedTurn {
        val text = visible(raw.replace("\r", "")).replace('\n', ' ').replace(Regex("\\s+"), " ").trim()
        // Обрезанный лимитом ответ: оставляем только законченные предложения.
        var narrative = Text.splitSentences(text).filter { it.last() in ".!?…»" }.joinToString(" ")
        // Лишние закрывающие кавычки в конце («…сказала она.»») — частая привычка маленьких моделей.
        while (narrative.endsWith("»") && narrative.count { it == '»' } > narrative.count { it == '«' }) narrative = narrative.dropLast(1).trimEnd()
        if (narrative.isNotEmpty() && narrative.last() !in ".!?…»") narrative += "."
        narrative = fixSlips(narrative)
        val letters = narrative.count { it in 'а'..'я' || it in 'А'..'Я' || it == 'ё' }
        val problem = when {
            narrative.length < 12 || letters < 10 -> "пустой или обрезанный ответ"
            echoes(narrative, action) -> "ответ повторяет действие игрока"
            else -> ""
        }
        return ParsedTurn(narrative, problem.isEmpty(), problem)
    }

    /** Частые описки маленьких моделей, у которых правильный вариант однозначен: «вы стоили» в рассказе — всегда «вы стояли». */
    fun fixSlips(text: String): String = text.replace(Regex("(?<![А-Яа-яЁё])([Вв]ы) стоили(?![а-яё])"), "$1 стояли")

    /** Доля слов ответа, уже встречавшихся в другом тексте (по первым пяти буквам). */
    fun overlap(narrative: String, other: String): Double {
        val o = Text.words(other).filter { it.length >= 4 }.map { it.take(5) }.toSet()
        val n = Text.words(narrative).filter { it.length >= 4 }.map { it.take(5) }
        return if (n.size < 4 || o.isEmpty()) 0.0 else n.count { it in o }.toDouble() / n.size
    }

    /** Маленькая модель иногда просто пересказывает ввод игрока — такой ответ считаем негодным. */
    private fun echoes(narrative: String, action: String): Boolean {
        val a = Text.words(action).filter { it.length >= 4 }.map { it.take(4) }.toSet()
        val n = Text.words(narrative).filter { it.length >= 4 }.map { it.take(4) }
        if (a.size < 3 || n.isEmpty()) return false
        return n.count { it in a }.toDouble() / n.size > 0.75
    }
}
