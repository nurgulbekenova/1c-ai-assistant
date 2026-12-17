
// ==========================================
// ИНТЕЛЛЕКТУАЛЬНЫЕ ОТЧЁТЫ
// ==========================================

let aiReportText = "";
let aiReportSummary = "";
let aiReportBusy = false;


// ==========================================
// ИНТЕРФЕЙС ОТЧЁТА
// ==========================================

function mountAIReport() {

    const content = document.getElementById("content");

    content.insertAdjacentHTML("beforeend", `

        <section class="panel ai-report-panel">

            <div class="ai-report-heading">

                <div class="ocr-icon">
                    <i data-lucide="file-chart-column"></i>
                </div>

                <div>
                    <h2>Интеллектуальный отчёт</h2>

                    <p>
                        Автоматическое аналитическое заключение
                        на основе данных предприятия
                    </p>
                </div>

            </div>

            <div class="ai-report-actions">

                <button class="btn"
                        id="generate-ai-report">
                    <i data-lucide="sparkles"></i>
                    Сформировать отчёт
                </button>

                <button class="btn btn--secondary"
                        id="download-ai-report">
                    <i data-lucide="download"></i>
                    Скачать отчёт
                </button>

            </div>

            <p id="ai-report-status"></p>

            <div class="ai-report-result"
                 id="ai-report-result">

            </div>

        </section>
    `);

    document.getElementById("generate-ai-report")
        .addEventListener("click", generateAIReport);

    document.getElementById("download-ai-report")
        .addEventListener("click", downloadAIReport);

    updateAIReportUI();

}


// ==========================================
// ОБНОВЛЕНИЕ ИНТЕРФЕЙСА
// ==========================================

function updateAIReportUI(errorMessage = "") {

    const result = document.getElementById("ai-report-result");
    const status = document.getElementById("ai-report-status");

    const generateBtn = document.getElementById(
        "generate-ai-report"
    );

    const downloadBtn = document.getElementById(
        "download-ai-report"
    );

    if (!result || !status || !generateBtn || !downloadBtn) {
        return;
    }

    generateBtn.disabled = aiReportBusy;
    downloadBtn.disabled = aiReportBusy || !aiReportText;

    generateBtn.innerHTML = aiReportBusy

        ? `<i data-lucide="loader-circle"></i> Формирование...`

        : `<i data-lucide="sparkles"></i> Сформировать отчёт`;

    if (aiReportBusy) {

        status.textContent =
            "ИИ анализирует данные предприятия...";

    } else if (errorMessage) {

        status.textContent = errorMessage;

    } else if (aiReportText) {

        status.textContent =
            "Отчёт сформирован. Проверьте выводы модели.";

    } else {

        status.textContent =
            "Нажмите кнопку для формирования отчёта.";

    }

    if (aiReportText) {

        result.innerHTML = formatMessage({
            role: "ai",
            text: aiReportSummary + "\n\n" + aiReportText
        });

    } else {

        result.textContent =
            "Здесь будет отображаться аналитическое заключение.";

    }

    refreshIcons();

}


// ==========================================
// ФОРМИРОВАНИЕ ОТЧЁТА
// ==========================================


async function generateAIReport() {

    if (aiReportBusy || isThinking) return;

    aiReportBusy = true;
    aiReportText = "";
    aiReportSummary = "";

    updateAIReportUI();

    let errorMessage = "";

    try {

        const totals = calculateTotals();
        const errors = checkDocuments();

        // Первый и последний месяцы
        const first = finances[0];
        const last = finances[finances.length - 1];

        if (finances.length < 2) {
            throw new Error("Недостаточно финансовых данных");
        }

        const firstProfit = first.income - first.expense;
        const lastProfit = last.income - last.expense;

        // Расчёт динамики в процентах
        function growth(start, end) {

            if (start <= 0) return "не рассчитывается";

            const percent = (end - start) / start * 100;

            return (percent > 0 ? "+" : "") +
                percent.toFixed(2) + "%";

        }

        const incomeGrowth = growth(
            first.income,
            last.income
        );

        const expenseGrowth = growth(
            first.expense,
            last.expense
        );

        const profitGrowth = growth(
            firstProfit,
            lastProfit
        );

        // Расчёт финансовых прогнозов
        const futureIncome = linearRegression(
            finances.map(item => item.income)
        );

        const futureExpense = linearRegression(
            finances.map(item => item.expense)
        );

        const futureMonths = [
            "Январь 2027",
            "Февраль 2027",
            "Март 2027"
        ];

        const forecast = futureMonths.map((month, index) => ({

            month: month,

            income: futureIncome[index],

            expense: futureExpense[index],

            profit:
                futureIncome[index] -
                futureExpense[index]

        }));

        // Количество документов с ошибками
        const invalidCount = new Set(
            errors.map(error => error.index)
        ).size;

        // Формируем точную часть отчёта
        aiReportSummary = `

## 1. Финансовые показатели

- **Период:** ${first.month} — ${last.month} 2026
- **Доходы:** ${money(totals.income)}
- **Расходы:** ${money(totals.expense)}
- **Прибыль:** ${money(totals.profit)}
- **Рентабельность продаж:** ${totals.margin.toFixed(2)}%

## 2. Динамика финансовых показателей

| Показатель | ${first.month} | ${last.month} | Изменение |
|---|---:|---:|---:|
| Доходы | ${money(first.income)} | ${money(last.income)} | ${incomeGrowth} |
| Расходы | ${money(first.expense)} | ${money(last.expense)} | ${expenseGrowth} |
| Прибыль | ${money(firstProfit)} | ${money(lastProfit)} | ${profitGrowth} |

## 3. Проверка документов

- **Всего документов:** ${documents.length}
- **Без ошибок:** ${documents.length - invalidCount}
- **С ошибками:** ${invalidCount}
- **Несоответствий:** ${errors.length}

${errors.length
    ? errors.map(error =>
        "- " + error.number + ": " +
        error.title + ". " +
        error.description
    ).join("\n")
    : "Ошибок не обнаружено."}

## 4. Финансовый прогноз

Метод: линейная регрессия.

| Месяц | Доход | Расход | Прибыль |
|---|---:|---:|---:|
${forecast.map(item =>
    "| " + item.month +
    " | " + money(item.income) +
    " | " + money(item.expense) +
    " | " + money(item.profit) + " |"
).join("\n")}

Прогноз является ориентировочным и не учитывает сезонность.

## 5. Аналитическое заключение ИИ

        `.trim();

        // Передаём модели только необходимые данные
        const context = {

            financialSummary: totals,

            comparison: {
                firstMonth: first.month,
                lastMonth: last.month,

                firstIncome: first.income,
                lastIncome: last.income,

                firstExpense: first.expense,
                lastExpense: last.expense,

                firstProfit: firstProfit,
                lastProfit: lastProfit,

                incomeGrowth: incomeGrowth,
                expenseGrowth: expenseGrowth,
                profitGrowth: profitGrowth
            },

            totalDocuments: documents.length,

            invalidDocuments: invalidCount,

            validDocuments:
                documents.length - invalidCount,

            errorCount: errors.length,

            documentErrors: errors.map(error => ({
                number: error.number,
                title: error.title,
                description: error.description
            })),

            forecast: forecast

        };

        const question = `
Сформируй краткое аналитическое заключение для руководителя.

Используй три раздела:
1. Общая оценка финансового состояния.
2. Основные выявленные риски.
3. Рекомендации руководителю.

Все числовые показатели и прогнозы уже рассчитаны программно.
Не повторяй числовые значения и таблицы.
Не выполняй собственные вычисления.
Не придумывай причины изменения доходов и расходов.
Не придумывай категории расходов.
Основывай выводы только на предоставленных данных.
Не более 100 слов. Ответ на русском языке.
        `;

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                question: question,
                context: context,
                history: [],
                stream: false
            }),

            signal: AbortSignal.timeout(250000)

        });

        if (!response.ok) {

            throw new Error(
                "Ошибка формирования отчёта"
            );

        }

        const data = await response.json();

        if (
            typeof data.answer !== "string" ||
            !data.answer.trim()
        ) {

            throw new Error("ИИ вернул пустой ответ");

        }

        aiReportText = data.answer;

    } catch (error) {

        console.error("Ошибка отчёта:", error);

        errorMessage =
            "Не удалось сформировать отчёт: " +
            error.message;

    } finally {

        aiReportBusy = false;

        updateAIReportUI(errorMessage);

    }

}

// ==========================================
// СКАЧИВАНИЕ ОТЧЁТА
// ==========================================

function downloadAIReport() {

    if (!aiReportText || aiReportBusy) return;

    const report = [

        "1C AI ASSISTANT",
        "ИНТЕЛЛЕКТУАЛЬНЫЙ ФИНАНСОВЫЙ ОТЧЁТ",

        "",

        "Автор: Бекенова Нургул",
        "Дата скачивания: " + new Date().toLocaleDateString("ru-RU"),
        "Источник: учебные данные",
        "Модель: Qwen 2.5:3B",

        "",

        aiReportSummary,
        aiReportText,

        "",

        "Примечание: выводы ИИ требуют проверки специалистом."

    ].join("\n");

    const blob = new Blob(
        ["\uFEFF", report],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "AI-financial-report.txt";

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

}
