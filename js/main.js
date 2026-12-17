// ==========================================
// 1. ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ==========================================

let finances = [];
let documents = [];
let charts = [];
let currentPage = "dashboard";
let ready = false;

const API_URL = "http://127.0.0.1:3000/api/chat";

let isThinking = false;

let chatHistory = [
    {
        role: "ai",
        text: "Здравствуйте, Нургул! Я интеллектуальный помощник системы 1С на базе языковой модели Qwen 2.5. Могу анализировать финансы, объяснять ошибки в документах, интерпретировать прогнозы и давать рекомендации."
    }
];

const content = document.querySelector("#content");
const pageTitle = document.querySelector("#page-title");

const navButtons = document.querySelectorAll(
    ".sidebar__link"
);

const titles = {
    dashboard: "Главная панель",
    assistant: "ИИ-помощник",
    documents: "Бухгалтерские документы",
    validation: "Проверка ошибок",
    finances: "Финансовый анализ",
    forecast: "Прогнозирование",
    reports: "Отчёты",
    settings: "Настройки"
};


// ==========================================
// 2. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ==========================================

function money(value) {
    return new Intl.NumberFormat("ru-RU", {
        maximumFractionDigits: 2
    }).format(value) + " сом";
}

function escapeHTML(value) {
    const element = document.createElement("div");
    element.textContent = String(value ?? "");
    return element.innerHTML;
}

function refreshIcons() {
    if (window.lucide) {
        lucide.createIcons();
    }
}

function destroyCharts() {
    charts.forEach(chart => chart.destroy());
    charts = [];
}

function heading(title, description) {
    return `
        <div class="page-heading">
            <h1>${title}</h1>
            <p>${description}</p>
        </div>
    `;
}

function calculateTotals() {
    const income = finances.reduce(
        (sum, item) => sum + item.income, 0
    );

    const expense = finances.reduce(
        (sum, item) => sum + item.expense, 0
    );

    const profit = income - expense;

    const margin = income
        ? profit / income * 100
        : 0;

    return {
        income,
        expense,
        profit,
        margin
    };
}


// ==========================================
// 3. ЗАГРУЗКА ДАННЫХ
// ==========================================

async function loadJSON(path) {
    const response = await fetch(path);

    if (!response.ok) {
        throw new Error("Не удалось загрузить " + path);
    }

    return response.json();
}

async function init() {
    try {
        const result = await Promise.all([
            loadJSON("./data/finances.json"),
            loadJSON("./data/documents.json")
        ]);

        finances = result[0];
        documents = result[1];

        ready = true;

        renderPage("dashboard");

        console.log("1C AI Assistant запущен!");
        console.log("Финансы:", finances);
        console.log("Документы:", documents);

    } catch (error) {
        content.textContent =
            "Ошибка загрузки данных. Проверьте JSON-файлы и Live Server.";

        console.error(error);
    }
}


// ==========================================
// 4. ПРОВЕРКА ДОКУМЕНТОВ
// ==========================================

function checkDocuments() {
    const errors = [];
    const existing = new Set();

    documents.forEach((doc, index) => {

        // Проверка ИНН
        if (!String(doc.inn ?? "").trim()) {
            errors.push({
                index,
                number: doc.number,
                title: "Отсутствует ИНН",
                description:
                    "Не заполнен ИНН контрагента " +
                    doc.company
            });
        }

        // Проверка суммы
        const expected = doc.quantity * doc.price;

        if (Math.abs(doc.amount - expected) > 0.01) {
            errors.push({
                index,
                number: doc.number,
                title: "Несоответствие суммы",
                description:
                    `Указано ${money(doc.amount)}. ` +
                    `Расчётная сумма: ${money(expected)}.`
            });
        }

        // Проверка дубликатов
        const key = JSON.stringify([
            doc.company,
            doc.number,
            doc.date,
            doc.type
        ]);

        if (existing.has(key)) {
            errors.push({
                index,
                number: doc.number,
                title: "Дубликат документа",
                description:
                    "Документ с такими реквизитами уже существует."
            });
        }

        existing.add(key);
    });

    return errors;
}


// ==========================================
// 5. КАРТОЧКИ ПОКАЗАТЕЛЕЙ
// ==========================================

function statCard(icon, label, value, note, color = "") {
    return `
        <article class="stat-card">
            <div class="stat-card__icon">
                <i data-lucide="${icon}"></i>
            </div>

            <p>${label}</p>

            <h3 class="${color}">
                ${value}
            </h3>

            <small>${note}</small>
        </article>
    `;
}

function renderStats() {
    const totals = calculateTotals();

    return `
        <div class="stats">

            ${statCard(
                "wallet",
                "Общий доход",
                money(totals.income),
                "За весь период"
            )}

            ${statCard(
                "credit-card",
                "Общий расход",
                money(totals.expense),
                "За весь период"
            )}

            ${statCard(
                "trending-up",
                "Прибыль",
                money(totals.profit),
                "Доходы минус расходы",
                totals.profit >= 0 ? "success" : "danger"
            )}

            ${statCard(
                "alert-triangle",
                "Выявлено ошибок",
                checkDocuments().length,
                "Требуют проверки",
                "danger"
            )}

        </div>
    `;
}


// ==========================================
// 6. ПОСТРОЕНИЕ ГРАФИКОВ
// ==========================================

function createChart(id, type, labels, datasets) {
    const canvas = document.getElementById(id);

    if (!canvas) return;

    if (!window.Chart) {
        canvas.parentElement.textContent =
            "График недоступен. Проверьте интернет.";
        return;
    }

    const styles = getComputedStyle(document.body);

    const textColor = styles
        .getPropertyValue("--muted").trim();

    const borderColor = styles
        .getPropertyValue("--border").trim();

    const chart = new Chart(canvas, {
        type,

        data: {
            labels,
            datasets
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    labels: {
                        color: textColor
                    }
                }
            },

            ...(type !== "doughnut" ? {
                scales: {
                    x: {
                        ticks: {
                            color: textColor
                        },
                        grid: {
                            color: borderColor
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: textColor
                        },
                        grid: {
                            color: borderColor
                        }
                    }
                }
            } : {})
        }
    });

    charts.push(chart);
}

function financeChart(id) {
    createChart(
        id,
        "bar",
        finances.map(item => item.month),
        [
            {
                label: "Доходы",
                data: finances.map(item => item.income),
                backgroundColor: "#8b5cf6",
                borderRadius: 6
            },
            {
                label: "Расходы",
                data: finances.map(item => item.expense),
                backgroundColor: "#64748b",
                borderRadius: 6
            }
        ]
    );
}


// ==========================================
// 7. ГЛАВНАЯ СТРАНИЦА
// ==========================================

function renderDashboard() {
    const totals = calculateTotals();

    content.innerHTML = `
        ${heading(
            "Добро пожаловать, Нургул!",
            "Обзор финансового состояния предприятия"
        )}

        ${renderStats()}

        <div class="panel">
            <h2>Финансовая динамика</h2>

            <div class="chart-box">
                <canvas id="dashboard-chart"></canvas>
            </div>
        </div>

        <div class="ai-banner">
            <i data-lucide="sparkles"></i>

            <div>
                <h3>Рекомендация помощника</h3>

                <p>
                    Рентабельность продаж составляет
                    ${totals.margin.toFixed(2)}%.
                    Обнаружено несоответствий в документах:
                    ${checkDocuments().length}.
                    Рекомендуется проверить документы
                    перед формированием отчётности.
                </p>
            </div>
        </div>

        <button class="btn" data-open="assistant">
            <i data-lucide="bot"></i>
            Открыть помощника
        </button>
    `;

    financeChart("dashboard-chart");
}


// ==========================================
// 8. БУХГАЛТЕРСКИЕ ДОКУМЕНТЫ
// ==========================================

function documentRows(search = "") {
    const errors = checkDocuments();

    return documents.map((doc, index) => {

        const searchable = [
            doc.number,
            doc.company,
            doc.type
        ].join(" ").toLowerCase();

        if (!searchable.includes(search.toLowerCase())) {
            return "";
        }

        const hasError = errors.some(
            error => error.index === index
        );

        return `
            <tr>
                <td>${escapeHTML(doc.number)}</td>
                <td>${escapeHTML(doc.type)}</td>
                <td>${escapeHTML(doc.date)}</td>
                <td>${escapeHTML(doc.company)}</td>
                <td>${money(doc.amount)}</td>

                <td>
                    <span class="tag ${
                        hasError
                            ? "tag--danger"
                            : "tag--success"
                    }">
                        ${hasError ? "Ошибка" : "Проверено"}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

function renderDocuments() {
    content.innerHTML = `
        ${heading(
            "Бухгалтерские документы",
            "Просмотр и загрузка первичной документации"
        )}

        <div class="panel">

            <div class="toolbar">

                <input
                    class="input"
                    id="document-search"
                    placeholder="Поиск документов..."
                >

                <button class="btn" id="upload-btn">
                    <i data-lucide="upload"></i>
                    Загрузить JSON
                </button>

                <input
                    type="file"
                    id="file-input"
                    accept=".json"
                    hidden
                >

            </div>

            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Номер</th>
                            <th>Тип</th>
                            <th>Дата</th>
                            <th>Контрагент</th>
                            <th>Сумма</th>
                            <th>Статус</th>
                        </tr>
                    </thead>

                    <tbody id="document-rows">
                        ${documentRows()}
                    </tbody>
                </table>
            </div>

        </div>

        <p>Всего документов: ${documents.length}</p>
    `;

    document.getElementById("document-search")
        .addEventListener("input", event => {

            document.getElementById("document-rows")
                .innerHTML = documentRows(event.target.value);
        });

    const fileInput = document.getElementById("file-input");

    document.getElementById("upload-btn")
        .addEventListener("click", () => {
            fileInput.click();
        });

    fileInput.addEventListener("change", async event => {
        const file = event.target.files[0];

        if (!file) return;

        try {
            const imported = JSON.parse(await file.text());

            const valid = Array.isArray(imported)
                && imported.length > 0
                && imported.every(doc =>
                    doc &&
                    typeof doc.number === "string" &&
                    typeof doc.company === "string" &&
                    typeof doc.date === "string" &&
                    typeof doc.type === "string" &&
                    Number.isFinite(doc.amount) &&
                    Number.isFinite(doc.quantity) &&
                    Number.isFinite(doc.price)
                );

            if (!valid) {
                throw new Error("Неверная структура данных");
            }

            documents.push(...imported);

            renderPage("documents");

            alert("Документы успешно загружены!");

        } catch (error) {
            alert("Ошибка: " + error.message);
        }
    });
}


// ==========================================
// 9. СТРАНИЦА ПРОВЕРКИ ОШИБОК
// ==========================================

function renderValidation() {
    const errors = checkDocuments();

    content.innerHTML = `
        ${heading(
            "Интеллектуальная проверка",
            "Автоматический поиск несоответствий в документах"
        )}

        <div class="stats">

            ${statCard(
                "files",
                "Документов",
                documents.length,
                "Всего в системе"
            )}

            ${statCard(
                "shield-check",
                "Без ошибок",
                documents.length -
                    new Set(errors.map(e => e.index)).size,
                "Прошли проверку",
                "success"
            )}

            ${statCard(
                "alert-triangle",
                "Несоответствия",
                errors.length,
                "Результат проверки",
                "danger"
            )}

        </div>

        <div class="panel">

            <h2>Результаты проверки</h2>

            ${
                errors.length
                    ? errors.map(error => `
                        <div class="alert">

                            <i data-lucide="alert-triangle"></i>

                            <div>
                                <h3>
                                    ${escapeHTML(error.title)}
                                </h3>

                                <p>
                                    Документ:
                                    ${escapeHTML(error.number)}
                                </p>

                                <p>
                                    ${escapeHTML(error.description)}
                                </p>
                            </div>

                        </div>
                    `).join("")
                    : `<p class="success">Ошибок не обнаружено.</p>`
            }

            <button class="btn" data-open="validation">
                <i data-lucide="refresh-cw"></i>
                Повторить проверку
            </button>

        </div>
    `;
}


// ==========================================
// 10. ФИНАНСОВЫЙ АНАЛИЗ
// ==========================================

function renderFinances() {
    const totals = calculateTotals();

    content.innerHTML = `
        ${heading(
            "Финансовый анализ",
            "Анализ доходов, расходов и прибыли"
        )}

        ${renderStats()}

        <div class="grid-2">

            <div class="panel">
                <h2>Доходы и расходы</h2>

                <div class="chart-box">
                    <canvas id="finance-chart"></canvas>
                </div>
            </div>

            <div class="panel">
                <h2>Структура дохода</h2>

                <div class="chart-box">
                    <canvas id="structure-chart"></canvas>
                </div>
            </div>

        </div>

        <div class="panel">
            <h2>Помесячная статистика</h2>

            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Месяц</th>
                            <th>Доход</th>
                            <th>Расход</th>
                            <th>Прибыль</th>
                            <th>Рентабельность</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${finances.map(item => `
                            <tr>
                                <td>${escapeHTML(item.month)}</td>
                                <td>${money(item.income)}</td>
                                <td>${money(item.expense)}</td>
                                <td class="success">
                                    ${money(item.income - item.expense)}
                                </td>
                                <td>
                                    ${item.income
                                        ? (
                                            (item.income - item.expense)
                                            / item.income * 100
                                        ).toFixed(2)
                                        : "0.00"
                                    }%
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>

        </div>
    `;

    financeChart("finance-chart");

    createChart(
        "structure-chart",
        "doughnut",
        ["Расходы", "Прибыль"],
        [{
            data: [totals.expense, totals.profit],
            backgroundColor: ["#64748b", "#8b5cf6"],
            borderWidth: 0
        }]
    );
}


// ==========================================
// 11. ЛИНЕЙНАЯ РЕГРЕССИЯ
// ==========================================

function linearRegression(values, futureCount = 3) {
    const n = values.length;

    if (n < 2) return [];

    const x = values.map((_, index) => index + 1);

    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);

    const sumXY = x.reduce(
        (sum, value, index) =>
            sum + value * values[index],
        0
    );

    const sumX2 = x.reduce(
        (sum, value) => sum + value ** 2,
        0
    );

    const slope =
        (n * sumXY - sumX * sumY) /
        (n * sumX2 - sumX ** 2);

    const intercept =
        (sumY - slope * sumX) / n;

    return Array.from(
        { length: futureCount },
        (_, index) =>
            Math.round(
                intercept + slope * (n + index + 1)
            )
    );
}


// ==========================================
// 12. ПРОГНОЗИРОВАНИЕ
// ==========================================

function renderForecast() {
    const incomes = finances.map(item => item.income);
    const expenses = finances.map(item => item.expense);

    const futureIncome = linearRegression(incomes);
    const futureExpense = linearRegression(expenses);

    const months = [
        "Январь 2027",
        "Февраль 2027",
        "Март 2027"
    ];

    content.innerHTML = `
        ${heading(
            "Прогнозирование",
            "Прогноз финансовых показателей на 3 месяца"
        )}

        <div class="ai-banner">
            <i data-lucide="brain-circuit"></i>

            <div>
                <h3>Метод линейной регрессии</h3>

                <p>
                    Прогноз рассчитывается по историческим
                    финансовым данным. Это учебная модель,
                    не учитывающая сезонность и внешние факторы.
                </p>
            </div>
        </div>

        <div class="panel">
            <h2>Прогноз доходов</h2>

            <div class="chart-box">
                <canvas id="forecast-chart"></canvas>
            </div>
        </div>

        <div class="panel">
            <h2>Прогнозируемые показатели</h2>

            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Месяц</th>
                            <th>Доход</th>
                            <th>Расход</th>
                            <th>Прибыль</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${months.map((month, index) => `
                            <tr>
                                <td>${month}</td>
                                <td>${money(futureIncome[index])}</td>
                                <td>${money(futureExpense[index])}</td>
                                <td class="success">
                                    ${money(
                                        futureIncome[index] -
                                        futureExpense[index]
                                    )}
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    createChart(
        "forecast-chart",
        "line",
        [
            ...finances.map(item => item.month),
            ...months
        ],
        [
            {
                label: "Фактический доход",
                data: [...incomes, null, null, null],
                borderColor: "#8b5cf6",
                backgroundColor: "#8b5cf6",
                tension: 0.3
            },
            {
                label: "Прогноз",
                data: [
                    ...Array(incomes.length - 1).fill(null),
                    incomes[incomes.length - 1],
                    ...futureIncome
                ],
                borderColor: "#34d399",
                backgroundColor: "#34d399",
                borderDash: [6, 6],
                tension: 0.3
            }
        ]
    );
}


// ==========================================
// 13. ЛОГИКА ПОМОЩНИКА
// ==========================================


function getAIContext() {
    const totals = calculateTotals();

    return {
        currency: "сом",

        period: "Июль — Декабрь 2026",

        financialSummary: {
            income: totals.income,
            expense: totals.expense,
            profit: totals.profit,

            salesMargin:
                Number(totals.margin.toFixed(2)),

            costProfitability: totals.expense
                ? Number(
                    (
                        totals.profit /
                        totals.expense * 100
                    ).toFixed(2)
                )
                : null
        },

        monthlyFinances: finances.map(item => ({
            month: item.month,
            income: item.income,
            expense: item.expense,
            profit: item.income - item.expense
        })),

        documentCount: documents.length,
        errorCount: checkDocuments().length,

        invalidDocumentCount: new Set(
            checkDocuments().map(error => error.index)
        ).size,

        validDocumentCount: documents.length -
            new Set(
                checkDocuments().map(error => error.index)
            ).size,

        documentErrors: checkDocuments().map(error => ({
            number: error.number,
            title: error.title,
            description: error.description
        })),

        forecast: {
            months: [
                "Январь 2027",
                "Февраль 2027",
                "Март 2027"
            ],

            income: linearRegression(
                finances.map(item => item.income)
            ),

            expense: linearRegression(
                finances.map(item => item.expense)
            )
        }
    };
}

function getConversationHistory() {

    const previousMessages = chatHistory.slice(1, -2);

    const history = [];

    for (let i = 0; i < previousMessages.length - 1; i++) {

        const userMessage = previousMessages[i];
        const aiMessage = previousMessages[i + 1];

        if (
            userMessage.role === "user" &&
            aiMessage.role === "ai" &&
            !aiMessage.streaming &&
            !aiMessage.failed
        ) {
            history.push(
                {
                    role: "user",
                    content: userMessage.text.slice(0, 400)
                },
                {
                    role: "assistant",
                    content: aiMessage.text.slice(0, 800)
                }
            );

            i++;
        }
    }

    return history.slice(-4);
}

async function askAI(question, onChunk) {

    const response = await fetch(API_URL, {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            question: question,
            context: getAIContext(),
            history: getConversationHistory(),
            stream: true
        }),

        signal: AbortSignal.timeout(250000)
    });

    if (!response.ok) {
        throw new Error("Ошибка подключения к ИИ");
    }

    if (!response.body) {
        throw new Error("Поток ответа недоступен");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");

    let buffer = "";
    let fullAnswer = "";
    let completed = false;

    function processLine(line) {

        if (!line.trim()) return;

        const data = JSON.parse(line);

        if (data.error) {
            throw new Error(data.error);
        }

        if (data.message?.content) {

            fullAnswer += data.message.content;

            onChunk(fullAnswer);
        }

        if (data.done) {
            completed = true;
        }
    }

    try {
        while (true) {

            const { done, value } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, {
                stream: true
            });

            const lines = buffer.split("\n");

            buffer = lines.pop() || "";

            for (const line of lines) {
                processLine(line);
            }
        }

        buffer += decoder.decode();

        if (buffer.trim()) {
            processLine(buffer);
        }

        if (!completed || !fullAnswer.trim()) {
            throw new Error("Ответ ИИ не завершён");
        }

        return fullAnswer;

    } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}

function generateAnswer(question) {
    const text = question.toLowerCase();
    const totals = calculateTotals();
    const errors = checkDocuments();

    if (/ошиб|дубликат|документ|накладн|проверк/.test(text)) {

        if (!errors.length) {
            return "Ошибок в документах не обнаружено.";
        }

        return `Обнаружено несоответствий: ${errors.length}.\n\n` +
            errors.map((error, index) =>
                `${index + 1}. ${error.number}: ` +
                `${error.title}.\n${error.description}`
            ).join("\n\n");
    }

    if (/прогноз|будущ|следующ/.test(text)) {
        const prediction = linearRegression(
            finances.map(item => item.income)
        );

        return "Прогноз доходов методом линейной регрессии:\n\n" +
            prediction.map((value, index) =>
                `${index + 1}-й месяц: ${money(value)}`
            ).join("\n") +
            "\n\nПрогноз является ориентировочным.";
    }

    if (/рентабельност/.test(text)) {
        return `Рентабельность продаж составляет ` +
            `${totals.margin.toFixed(2)}%.\n\n` +
            `Формула: прибыль / доход × 100%.`;
    }

    if (/прибыл/.test(text)) {
        return `Общая прибыль: ${money(totals.profit)}.\n\n` +
            `Доходы: ${money(totals.income)}.\n` +
            `Расходы: ${money(totals.expense)}.`;
    }

    if (/расход|затрат/.test(text)) {
        const first = finances[0];
        const last = finances[finances.length - 1];

        const growth = first.expense
            ? (last.expense - first.expense)
                / first.expense * 100
            : 0;

        return `Общие расходы: ${money(totals.expense)}.\n\n` +
            `За рассматриваемый период расходы ` +
            `изменились на ${growth.toFixed(2)}%.\n` +
            `Расходы последнего месяца: ${money(last.expense)}.`;
    }

    if (/доход|выручк/.test(text)) {
        return `Общий доход: ${money(totals.income)}.\n\n` +
            `Средний месячный доход: ` +
            `${money(totals.income / finances.length)}.`;
    }

    if (/анализ|финанс|состояни|рекомендац/.test(text)) {
        return `Финансовый обзор предприятия:\n\n` +
            `Доходы: ${money(totals.income)}.\n` +
            `Расходы: ${money(totals.expense)}.\n` +
            `Прибыль: ${money(totals.profit)}.\n` +
            `Рентабельность: ${totals.margin.toFixed(2)}%.\n\n` +
            `Обнаружено ошибок: ${errors.length}.\n` +
            `Рекомендация: проверить документы и ` +
            `проанализировать динамику расходов.`;
    }

    return "Я работаю в демонстрационном режиме. " +
        "Могу ответить на вопросы о доходах, расходах, " +
        "прибыли, рентабельности, документах и прогнозах.";
}


// ==========================================
// 14. ИНТЕРФЕЙС ЧАТА
// ==========================================

function formatMessage(message) {

    if (message.role !== "ai") {
        return escapeHTML(message.text);
    }

    if (!window.marked || !window.DOMPurify) {
        return escapeHTML(message.text);
    }

    const html = marked.parse(message.text);

    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
            "p", "br", "strong", "b",
            "em", "i", "h1", "h2", "h3",
            "h4", "h5", "h6", "ul", "ol",
            "li", "blockquote", "hr",
            "code", "pre", "table", "thead",
            "tbody", "tr", "th", "td"
        ],

        ALLOWED_ATTR: []
    });
}

function renderAssistant() {
    content.innerHTML = `
        ${heading(
            "ИИ-помощник",
            "Интеллектуальный анализ бухгалтерских данных"
        )}

        <div class="panel chat">

            <h2>AI Assistant</h2>

           <div class="ai-model-status">
                <span class="ai-model-dot"></span>
                Qwen 2.5:3B · Локальная модель
            </div>

            <div class="chat__messages" id="messages">
                ${chatHistory.map((message, index) => `
                    <div
                        class="message message--${message.role}
                        ${message.streaming ? "message--streaming" : ""}"
                        data-message-index="${index}"
                    >${formatMessage(message)}</div>
                `).join("")}
            </div>

            <div class="suggestions">
                ${[
                    "Проанализируй финансы",
                    "Какая прибыль?",
                    "Проверь документы",
                    "Сделай прогноз",
                    "Какая рентабельность?"
                ].map(question => `
                    <button
                        class="suggestion"
                        data-question="${question}">
                        ${question}
                    </button>
                `).join("")}
            </div>

            <form class="chat__form" id="chat-form">

                <input
                    class="input"
                    id="chat-input"
                    placeholder="Задайте вопрос..."
                    autocomplete="off"
                    required
                >

                <button class="btn" type="submit"
                    ${isThinking ? "disabled" : ""}>

                    <i data-lucide="${isThinking ? "loader-circle" : "send"}"></i>

                    ${isThinking ? "Анализирую..." : "Отправить"}

                </button>

            </form>

        </div>
    `;

    const messages = document.getElementById("messages");
    messages.scrollTop = messages.scrollHeight;

    document.getElementById("chat-form")
        .addEventListener("submit", event => {
            event.preventDefault();

            const input = document.getElementById("chat-input");

            sendMessage(input.value);
        });

    document.querySelectorAll(".suggestion")
        .forEach(button => {
            button.addEventListener("click", () => {
                sendMessage(button.dataset.question);
            });
        });
}

async function sendMessage(question) {

    const value = question.trim();

    if (!value || isThinking) return;

    isThinking = true;

    // Добавляем сообщение пользователя
    chatHistory.push({
        role: "user",
        text: value
    });

    // Создаём сообщение помощника
    const aiMessage = {
        role: "ai",
        text: "Анализирую данные предприятия...",
        streaming: true
    };

    chatHistory.push(aiMessage);

    const messageIndex = chatHistory.length - 1;

    renderPage("assistant");

    let receivedAnswer = false;

    try {

        const answer = await askAI(
            value,
            (partialAnswer) => {

                receivedAnswer = true;

                aiMessage.text = partialAnswer;

                const messageElement =
                    document.querySelector(
                        `[data-message-index="${messageIndex}"]`
                    );

                if (messageElement) {
                    messageElement.innerHTML = formatMessage(aiMessage);
                }

                // Автоматическая прокрутка чата
                const messages =
                    document.getElementById("messages");

                if (messages) {
                    messages.scrollTop =
                        messages.scrollHeight;
                }
            }
        );

        aiMessage.text = answer;

    } catch (error) {
        
        console.error("Ошибка ИИ:", error);

        if (receivedAnswer) {
            aiMessage.text +=
                "\n\n**Внимание:** генерация была прервана.";
        } else {
            aiMessage.text =
                "**Локальная модель недоступна.**\n\n" +
                "Ответ резервного алгоритма:\n\n" +
                generateAnswer(value);
        }
        aiMessage.failed = true;

    } finally {

        aiMessage.streaming = false;

        isThinking = false;

        if (currentPage === "assistant") {
            renderPage("assistant");
        }
    }
}




// ==========================================
// 15. ФОРМИРОВАНИЕ ОТЧЁТОВ
// ==========================================

function downloadReport() {
    const totals = calculateTotals();
    const errors = checkDocuments();

    const report = [
        "1C AI ASSISTANT",
        "Финансовый отчёт",
        "Учебные данные",
        "",
        "Автор: Бекенова Нургул",
        "Дата: " + new Date().toLocaleDateString("ru-RU"),
        "",
        "Доходы: " + money(totals.income),
        "Расходы: " + money(totals.expense),
        "Прибыль: " + money(totals.profit),
        "Рентабельность: " + totals.margin.toFixed(2) + "%",
        "",
        "Документов: " + documents.length,
        "Обнаружено ошибок: " + errors.length,
        "",
        "Результаты проверки:",
        ...errors.map(error =>
            error.number + " — " + error.title +
            ": " + error.description
        )
    ].join("\n");

    const blob = new Blob(
        ["\uFEFF", report],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "financial-report.txt";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderReports() {
    content.innerHTML = `
        ${heading(
            "Отчёты",
            "Формирование результатов финансового анализа"
        )}

        ${renderStats()}

        <div class="panel">

            <h2>Сводный финансовый отчёт</h2>

            <p>
                Отчёт содержит финансовые показатели,
                количество документов и результаты проверки.
            </p>

            <br>

            <button class="btn" id="download-report">
                <i data-lucide="download"></i>
                Скачать отчёт
            </button>

        </div>
    `;

    document.getElementById("download-report")
        .addEventListener("click", downloadReport);
}


// ==========================================
// 16. НАСТРОЙКИ
// ==========================================

function renderSettings() {
    content.innerHTML = `
        ${heading(
            "Настройки",
            "Управление параметрами приложения"
        )}

        <div class="panel">
            <h2>Профиль пользователя</h2>

            <p>Имя: Бекенова Нургул</p>
            <p>Роль: Администратор (демо)</p>
            <p>Версия: 1.0.0</p>
        </div>

        <div class="panel">
            <h2>Внешний вид</h2>

            <button class="btn" id="change-theme">
                <i data-lucide="palette"></i>
                Переключить тему
            </button>
        </div>

        <div class="panel">
            <h2>О системе</h2>

            <p>
                1C AI Assistant — учебный прототип
                интеллектуального модуля для платформы
                1С:Предприятие.
            </p>

            <br>

            <p>
                Текущий режим: демонстрационные данные.
                Реальная интеграция с 1С и языковой моделью
                пока не подключена.
            </p>
        </div>
    `;

    document.getElementById("change-theme")
        .addEventListener("click", toggleTheme);
}


// ==========================================
// 17. ПЕРЕКЛЮЧЕНИЕ СТРАНИЦ
// ==========================================

const pages = {
    dashboard: renderDashboard,
    assistant: renderAssistant,
    documents: renderDocuments,
    validation: renderValidation,
    finances: renderFinances,
    forecast: renderForecast,
    reports: renderReports,
    settings: renderSettings
};

function renderPage(page) {
    if (!ready || !pages[page]) return;

    destroyCharts();

    currentPage = page;

    pageTitle.textContent = titles[page];

    navButtons.forEach(button => {
        const active = button.dataset.page === page;

        button.classList.toggle("active", active);

        if (active) {
            button.setAttribute("aria-current", "page");
        } else {
            button.removeAttribute("aria-current");
        }
    });

    pages[page]();

    if (page === "documents") {
        mountOCR();
    }

    if (page === "reports") {
        mountAIReport();
    }

    refreshIcons();
}

navButtons.forEach(button => {
    button.setAttribute(
        "aria-label",
        titles[button.dataset.page]
    );

    button.addEventListener("click", () => {
        renderPage(button.dataset.page);
    });
});

content.addEventListener("click", event => {
    const button = event.target.closest("[data-open]");

    if (button) {
        renderPage(button.dataset.open);
    }
});


// ==========================================
// 18. СВЕТЛАЯ И ТЁМНАЯ ТЕМА
// ==========================================

function updateThemeIcon() {
    const light = document.body.classList.contains("light");

    document.getElementById("theme-toggle").innerHTML =
        `<i data-lucide="${light ? "moon" : "sun"}"></i>`;

    refreshIcons();
}

function toggleTheme() {
    document.body.classList.toggle("light");

    const theme = document.body.classList.contains("light")
        ? "light"
        : "dark";

    localStorage.setItem("theme", theme);

    updateThemeIcon();

    renderPage(currentPage);
}

document.getElementById("theme-toggle")
    .addEventListener("click", toggleTheme);

if (localStorage.getItem("theme") === "light") {
    document.body.classList.add("light");
}

updateThemeIcon();


// ==========================================
// 19. ЗАПУСК ПРИЛОЖЕНИЯ
// ==========================================

init();