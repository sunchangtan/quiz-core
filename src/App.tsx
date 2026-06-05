import {
  Archive,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Database,
  Download,
  FileUp,
  Image as ImageIcon,
  Library,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  Upload
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createBrowserSqliteClient } from "./db/browserSqliteClient";
import { initializeDatabase } from "./db/setup";
import { createQuestionRepository, type QuestionRepository } from "./repositories/questionRepository";
import type {
  AnswerMode,
  AssetRecord,
  AttemptRecord,
  ChoicePayload,
  GraphicPatternPayload,
  PracticeQuestion,
  QuestionBankExport,
  QuestionDraftInput,
  QuestionPayload,
  QuestionRecord,
  QuestionStatus
} from "./types/question";

type Route = "dashboard" | "library" | "assets" | "practice" | "attempts" | "settings";
type PracticeSubmitResult = Awaited<ReturnType<QuestionRepository["submitAnswer"]>>;

const routes: Array<{ id: Route; label: string; icon: typeof Library }> = [
  { id: "dashboard", label: "工作台", icon: BarChart3 },
  { id: "library", label: "题库", icon: Library },
  { id: "assets", label: "素材", icon: ImageIcon },
  { id: "practice", label: "练习", icon: BookOpen },
  { id: "attempts", label: "记录", icon: Archive },
  { id: "settings", label: "设置", icon: Settings }
];

export function App() {
  const route = useHashRoute();
  const [repository, setRepository] = useState<QuestionRepository | null>(null);
  const [initMessage, setInitMessage] = useState("正在初始化浏览器 SQLite...");
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const client = createBrowserSqliteClient();
        await initializeDatabase(client);
        const info = await client.getStorageInfo();
        if (!cancelled) {
          setRepository(createQuestionRepository(client));
          setInitMessage(info.message);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = () => setRefreshKey((value) => value + 1);

  if (error) {
    return <Shell route={route} aside={null}><StatePanel title="本地数据库初始化失败" message={error} /></Shell>;
  }
  if (!repository) {
    return <Shell route={route} aside={null}><StatePanel title="题元库" message={initMessage} busy /></Shell>;
  }

  return (
    <Shell route={route} aside={<StorageBadge message={initMessage} />}>
      {route === "dashboard" && <DashboardPage repository={repository} refreshKey={refreshKey} />}
      {route === "library" && <LibraryPage repository={repository} refreshKey={refreshKey} reload={reload} />}
      {route === "assets" && <AssetsPage repository={repository} refreshKey={refreshKey} reload={reload} />}
      {route === "practice" && <PracticePage repository={repository} refreshKey={refreshKey} reload={reload} />}
      {route === "attempts" && <AttemptsPage repository={repository} refreshKey={refreshKey} />}
      {route === "settings" && <SettingsPage repository={repository} reload={reload} />}
    </Shell>
  );
}

function Shell({ route, aside, children }: { route: Route; aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">QC</span>
          <div>
            <strong>题元库</strong>
            <small>QuizCore</small>
          </div>
        </div>
        <nav>
          {routes.map((item) => {
            const Icon = item.icon;
            return (
              <a className={route === item.id ? "active" : ""} href={`#/${item.id}`} key={item.id}>
                <Icon size={18} />
                {item.label}
              </a>
            );
          })}
        </nav>
        {aside}
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

function StorageBadge({ message }: { message: string }) {
  return (
    <div className="storage-badge">
      <Database size={16} />
      <span>{message}</span>
    </div>
  );
}

function StatePanel({ title, message, busy }: { title: string; message: string; busy?: boolean }) {
  return (
    <section className="state-panel">
      {busy ? <RefreshCw className="spin" /> : <Database />}
      <h1>{title}</h1>
      <p>{message}</p>
    </section>
  );
}

function DashboardPage({ repository, refreshKey }: { repository: QuestionRepository; refreshKey: number }) {
  const [stats, setStats] = useState({ totalQuestions: 0, publishedQuestions: 0, attempts: 0, accuracy: 0 });
  useEffect(() => {
    void repository.getStats().then(setStats);
  }, [repository, refreshKey]);

  return (
    <section className="page">
      <PageTitle title="题库工作台" subtitle="本地题库、素材、练习和作答记录都保存在当前浏览器。" />
      <div className="metric-grid">
        <Metric label="题目总数" value={stats.totalQuestions} />
        <Metric label="已发布" value={stats.publishedQuestions} />
        <Metric label="作答次数" value={stats.attempts} />
        <Metric label="正确率" value={`${Math.round(stats.accuracy * 100)}%`} />
      </div>
      <div className="quick-grid">
        <QuickLink route="library" title="题目管理" icon={Library} />
        <QuickLink route="assets" title="素材库" icon={ImageIcon} />
        <QuickLink route="practice" title="开始练习" icon={BookOpen} />
        <QuickLink route="settings" title="备份恢复" icon={Settings} />
      </div>
    </section>
  );
}

function LibraryPage({
  repository,
  refreshKey,
  reload
}: {
  repository: QuestionRepository;
  refreshKey: number;
  reload: () => void;
}) {
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [filters, setFilters] = useState({ keyword: "", type: "all", status: "all", difficulty: "all" });
  const [editing, setEditing] = useState<QuestionDraftInput | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    setQuestions(await repository.listQuestions(filters as never));
    setAssets(await repository.listAssets());
  };
  useEffect(() => {
    void load();
  }, [repository, refreshKey, filters.keyword, filters.type, filters.status, filters.difficulty]);

  const createChoice = () => {
    setEditing({
      title: "未命名单选题",
      type: "choice",
      status: "draft",
      difficulty: "easy",
      description: "请选择正确答案。",
      instruction: "选择一个选项。",
      tags: ["本地题目"],
      knowledgePoints: [],
      payload: {
        type: "choice",
        answerMode: "single",
        options: [
          { key: "A", text: "选项 A" },
          { key: "B", text: "选项 B" }
        ]
      },
      answer: { answerMode: "single", correct: ["A"], explanation: "本题答案为 A。", score: 1 }
    });
  };

  const editQuestion = async (id: string) => {
    const exported = await repository.exportQuestionBank();
    const question = exported.questions.find((item) => item.id === id);
    const answer = exported.answers.find((item) => item.questionId === id);
    if (question && answer) {
      setEditing({
        ...question,
        answer: {
          answerMode: answer.answerMode,
          correct: answer.correct,
          explanation: answer.explanation,
          score: answer.score
        }
      });
    }
  };

  const save = async (input: QuestionDraftInput) => {
    try {
      await repository.saveQuestion(input);
      setEditing(null);
      setMessage("题目已保存");
      reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section className="page">
      <PageTitle title="题目管理" subtitle="本地创建、编辑、发布和归档题目。" />
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input value={filters.keyword} onChange={(event) => setFilters({ ...filters, keyword: event.target.value })} placeholder="搜索题目" />
        </div>
        <select value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}>
          <option value="all">全部题型</option>
          <option value="choice">选择题</option>
          <option value="graphic_pattern">图形规律</option>
        </select>
        <select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
          <option value="all">全部状态</option>
          <option value="draft">草稿</option>
          <option value="published">已发布</option>
          <option value="archived">已归档</option>
        </select>
        <button className="primary" onClick={createChoice}><Plus size={16} />新建单选</button>
      </div>
      {message && <div className="notice">{message}</div>}
      <div className="split">
        <div className="list-panel">
          {questions.map((question) => (
            <article className="row-card" key={question.id}>
              <div>
                <h3>{question.title}</h3>
                <p>{question.description}</p>
                <div className="chips">
                  <span>{question.type === "choice" ? "选择题" : "图形规律"}</span>
                  <span>{statusLabel(question.status)}</span>
                  <span>{question.difficulty}</span>
                  {question.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
              </div>
              <div className="row-actions">
                <button title="编辑" onClick={() => void editQuestion(question.id)}><Save size={16} /></button>
                <button title="发布" onClick={() => void repository.updateQuestionStatus(question.id, "published").then(reload)}><CheckCircle2 size={16} /></button>
                <button title="归档" onClick={() => void repository.updateQuestionStatus(question.id, "archived").then(reload)}><Archive size={16} /></button>
                <button title="删除" onClick={() => confirm("确认删除该题目？") && void repository.deleteQuestion(question.id).then(reload)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
        <QuestionEditor draft={editing} assets={assets} onCancel={() => setEditing(null)} onSave={(input) => void save(input)} />
      </div>
    </section>
  );
}

function QuestionEditor({
  draft,
  assets,
  onSave,
  onCancel
}: {
  draft: QuestionDraftInput | null;
  assets: AssetRecord[];
  onSave: (input: QuestionDraftInput) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<QuestionDraftInput | null>(draft);
  useEffect(() => setForm(draft), [draft]);

  if (!form) {
    return <aside className="editor-panel empty">选择题目或新建题目</aside>;
  }
  const answerText = form.answer.correct.join(",");
  const setPayload = (payload: QuestionPayload) => setForm({ ...form, payload, type: payload.type, answer: { ...form.answer, answerMode: payload.type === "choice" ? payload.answerMode : "single" } });

  return (
    <aside className="editor-panel">
      <label>标题<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
      <label>描述<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
      <div className="form-grid">
        <label>状态<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as QuestionStatus })}>
          <option value="draft">草稿</option>
          <option value="published">已发布</option>
          <option value="archived">已归档</option>
        </select></label>
        <label>难度<select value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value as QuestionDraftInput["difficulty"] })}>
          <option value="easy">easy</option>
          <option value="medium">medium</option>
          <option value="hard">hard</option>
        </select></label>
      </div>
      {form.payload.type === "choice" ? (
        <ChoicePayloadEditor payload={form.payload} setPayload={setPayload} />
      ) : (
        <GraphicPayloadEditor payload={form.payload} assets={assets} setPayload={setPayload} />
      )}
      <label>答案<input value={answerText} onChange={(event) => setForm({ ...form, answer: { ...form.answer, correct: event.target.value.split(",").map((key) => key.trim().toUpperCase()).filter(Boolean) } })} /></label>
      <label>解析<textarea value={form.answer.explanation} onChange={(event) => setForm({ ...form, answer: { ...form.answer, explanation: event.target.value } })} /></label>
      <div className="button-row">
        <button className="primary" onClick={() => onSave(form)}><Save size={16} />保存</button>
        <button onClick={onCancel}>取消</button>
      </div>
    </aside>
  );
}

function ChoicePayloadEditor({ payload, setPayload }: { payload: ChoicePayload; setPayload: (payload: ChoicePayload) => void }) {
  return (
    <div className="stack">
      <label>选择模式<select value={payload.answerMode} onChange={(event) => setPayload({ ...payload, answerMode: event.target.value as AnswerMode })}>
        <option value="single">单选</option>
        <option value="multiple">多选</option>
      </select></label>
      {payload.options.map((option, index) => (
        <label key={option.key}>{option.key}<input value={option.text} onChange={(event) => {
          const next = [...payload.options];
          next[index] = { ...option, text: event.target.value };
          setPayload({ ...payload, options: next });
        }} /></label>
      ))}
      <button onClick={() => setPayload({ ...payload, options: [...payload.options, { key: String.fromCharCode(65 + payload.options.length), text: "新选项" }] })}><Plus size={16} />添加选项</button>
    </div>
  );
}

function GraphicPayloadEditor({
  payload,
  assets,
  setPayload
}: {
  payload: GraphicPatternPayload;
  assets: AssetRecord[];
  setPayload: (payload: GraphicPatternPayload) => void;
}) {
  const graphicAssets = assets.filter((asset) => asset.type === "svg" || asset.source === "user");
  return (
    <div className="stack">
      <div className="form-grid">
        <label>行数<input type="number" value={payload.stem.layout.rows} min={1} onChange={(event) => setPayload({ ...payload, stem: { ...payload.stem, layout: { ...payload.stem.layout, rows: Number(event.target.value) } } })} /></label>
        <label>列数<input type="number" value={payload.stem.layout.cols} min={1} onChange={(event) => setPayload({ ...payload, stem: { ...payload.stem, layout: { ...payload.stem.layout, cols: Number(event.target.value) } } })} /></label>
      </div>
      {payload.options.map((option, index) => (
        <label key={option.key}>选项 {option.key}
          <select value={option.assetId} onChange={(event) => {
            const next = [...payload.options];
            next[index] = { ...option, assetId: event.target.value };
            setPayload({ ...payload, options: next });
          }}>
            {graphicAssets.map((asset) => <option value={asset.id} key={asset.id}>{asset.fileName}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}

function AssetsPage({
  repository,
  refreshKey,
  reload
}: {
  repository: QuestionRepository;
  refreshKey: number;
  reload: () => void;
}) {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    void repository.listAssets({ keyword }).then(setAssets);
  }, [repository, refreshKey, keyword]);

  const importAsset = async (file: File | undefined) => {
    if (!file) return;
    if (!["image/svg+xml", "image/png", "image/jpeg"].includes(file.type)) {
      setMessage("仅支持 SVG、PNG、JPG");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage("图片不能超过 2MB");
      return;
    }
    const dataUrl = await readAsDataUrl(file);
    const type = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "svg";
    await repository.addAsset({
      fileName: file.name,
      type,
      url: dataUrl,
      localDataUrl: dataUrl,
      alt: file.name,
      width: null,
      height: null
    });
    setMessage("素材已导入");
    reload();
  };

  return (
    <section className="page">
      <PageTitle title="素材库" subtitle="管理示例 SVG 和本地导入素材。" />
      <div className="toolbar">
        <div className="search-box"><Search size={16} /><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索素材" /></div>
        <label className="file-button"><Upload size={16} />导入图片<input type="file" accept=".svg,.png,.jpg,.jpeg,image/*" onChange={(event) => void importAsset(event.target.files?.[0])} /></label>
      </div>
      {message && <div className="notice">{message}</div>}
      <div className="asset-grid">
        {assets.map((asset) => (
          <figure className="asset-card" key={asset.id}>
            <img src={asset.localDataUrl || asset.url} alt={asset.alt} />
            <figcaption>
              <strong>{asset.fileName}</strong>
              <span>{asset.alt}</span>
              <small>{asset.source === "seed" ? "示例" : "本地"}</small>
            </figcaption>
            <button title="删除" onClick={() => void repository.deleteAsset(asset.id).then(reload).catch((err) => setMessage(err.message))}><Trash2 size={16} /></button>
          </figure>
        ))}
      </div>
    </section>
  );
}

function PracticePage({
  repository,
  refreshKey,
  reload
}: {
  repository: QuestionRepository;
  refreshKey: number;
  reload: () => void;
}) {
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [responsesByQuestion, setResponsesByQuestion] = useState<Record<string, string[]>>({});
  const [startedAt, setStartedAt] = useState(Date.now());
  const [resultsByQuestion, setResultsByQuestion] = useState<Record<string, PracticeSubmitResult>>({});
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void repository.listPublishedPracticeQuestions().then((items) => {
      setQuestions(items);
      setSelectedId((current) => items.some((item) => item.id === current) ? current : items[0]?.id || "");
    });
  }, [repository, refreshKey]);

  const current = questions.find((question) => question.id === selectedId) || null;
  const currentIndex = current ? questions.findIndex((question) => question.id === current.id) : -1;
  const currentResponse = current ? responsesByQuestion[current.id] ?? [] : [];
  const currentResult = current ? resultsByQuestion[current.id] ?? null : null;
  const answeredCount = questions.filter((question) => (responsesByQuestion[question.id]?.length ?? 0) > 0).length;
  const resultList = questions.map((question) => resultsByQuestion[question.id]).filter(Boolean);
  const chooseQuestion = (id: string) => {
    setSelectedId(id);
    setMessage(null);
  };
  const setCurrentResponse = (next: string[]) => {
    if (!current) return;
    setResponsesByQuestion((previous) => ({ ...previous, [current.id]: next }));
    setResultsByQuestion({});
    setSubmitted(false);
    setMessage(null);
  };
  const moveQuestion = (step: number) => {
    if (currentIndex < 0) return;
    const next = questions[currentIndex + step];
    if (next) chooseQuestion(next.id);
  };
  const resetGroup = () => {
    setResponsesByQuestion({});
    setResultsByQuestion({});
    setSubmitted(false);
    setMessage(null);
    setStartedAt(Date.now());
  };
  const submitGroup = async () => {
    const missing = questions.filter((question) => (responsesByQuestion[question.id]?.length ?? 0) === 0);
    if (missing.length > 0) {
      const firstMissing = missing[0];
      if (firstMissing) chooseQuestion(firstMissing.id);
      setMessage(`还有 ${missing.length} 道题未作答，请完成后再提交本组。`);
      return;
    }
    try {
      const timeSpentPerQuestion = Math.max(0, Math.round((Date.now() - startedAt) / 1000 / Math.max(questions.length, 1)));
      const submittedResults = await Promise.all(
        questions.map((question) => repository.submitAnswer(question.id, responsesByQuestion[question.id] ?? [], timeSpentPerQuestion))
      );
      setResultsByQuestion(Object.fromEntries(submittedResults.map((result) => [result.questionId, result])));
      setSubmitted(true);
      setMessage(null);
      reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section className="page practice-page">
      <PageTitle title="练习答题" subtitle="按题组完成所有题目后统一提交判分。" />
      {questions.length === 0 ? (
        <StatePanel title="暂无已发布题目" message="请在题库管理中发布题目，或在设置页重置示例数据。" />
      ) : (
        <div className="practice-layout">
          <div className="practice-nav">
            <button className="practice-step" disabled={currentIndex <= 0} onClick={() => moveQuestion(-1)}><ChevronLeft size={16} />上一题</button>
            <label className="question-jump">当前题目
              <select value={selectedId} onChange={(event) => chooseQuestion(event.target.value)}>
                {questions.map((question, index) => (
                  <option value={question.id} key={question.id}>第 {index + 1} 题｜{question.title}</option>
                ))}
              </select>
            </label>
            <button className="practice-step" disabled={currentIndex >= questions.length - 1} onClick={() => moveQuestion(1)}>下一题<ChevronRight size={16} /></button>
            <div className="practice-progress">
              <strong>第 {currentIndex + 1}/{questions.length} 题</strong>
              <span>已答 {answeredCount}/{questions.length}</span>
            </div>
          </div>
          {current && <QuestionRenderer question={current} response={currentResponse} setResponse={setCurrentResponse} />}
          {message && <div className="notice danger">{message}</div>}
          <div className="button-row">
            <button className="primary" disabled={submitted} onClick={() => void submitGroup()}><CheckCircle2 size={16} />{submitted ? "本组已提交" : "提交本组"}</button>
            <button onClick={resetGroup}><RotateCcw size={16} />重新作答</button>
          </div>
          {submitted && <GroupResultSummary results={resultList} total={questions.length} />}
          {currentResult && <ResultPanel result={currentResult} />}
        </div>
      )}
    </section>
  );
}

function QuestionRenderer({
  question,
  response,
  setResponse
}: {
  question: PracticeQuestion;
  response: string[];
  setResponse: (response: string[]) => void;
}) {
  const assetMap = useMemo(() => new Map(question.assets.map((asset) => [asset.id, asset])), [question.assets]);
  const toggle = (key: string, multiple: boolean) => {
    if (!multiple) {
      setResponse([key]);
      return;
    }
    setResponse(response.includes(key) ? response.filter((item) => item !== key) : [...response, key]);
  };

  if (question.payload.type === "choice") {
    const multiple = question.payload.answerMode === "multiple";
    return (
      <article className="question-panel">
        <h2>{question.title}</h2>
        <p>{question.description}</p>
        <div className="choice-list">
          {question.payload.options.map((option) => (
            <button className={response.includes(option.key) ? "selected" : ""} onClick={() => toggle(option.key, multiple)} key={option.key}>
              <span>{option.key}</span>{option.text}
            </button>
          ))}
        </div>
      </article>
    );
  }

  return (
    <article className="question-panel">
      <h2>{question.title}</h2>
      <p>{question.description}</p>
      <div className="stem-grid" style={{ gridTemplateColumns: `repeat(${question.payload.stem.layout.cols}, minmax(72px, 1fr))` }}>
        {question.payload.stem.cells.map((cell) => {
          const asset = assetMap.get(cell.assetId);
          return <img src={asset?.localDataUrl || asset?.url} alt={asset?.alt || ""} key={`${cell.row}-${cell.col}`} />;
        })}
      </div>
      <div className="graphic-options">
        {question.payload.options.map((option) => {
          const asset = assetMap.get(option.assetId);
          return (
            <button className={response.includes(option.key) ? "selected" : ""} onClick={() => setResponse([option.key])} key={option.key}>
              <span>{option.key}</span>
              <img src={asset?.localDataUrl || asset?.url} alt={asset?.alt || option.key} />
            </button>
          );
        })}
      </div>
    </article>
  );
}

function GroupResultSummary({ results, total }: { results: PracticeSubmitResult[]; total: number }) {
  const correctCount = results.filter((result) => result.isCorrect).length;
  const score = results.reduce((sum, result) => sum + result.score, 0);
  return (
    <section className="result-summary">
      <h3>本组结果</h3>
      <div className="summary-metrics">
        <span>已提交 {results.length}/{total}</span>
        <span>正确 {correctCount}</span>
        <span>总分 {score}</span>
      </div>
    </section>
  );
}

function ResultPanel({ result }: { result: PracticeSubmitResult }) {
  return (
    <section className={result.isCorrect ? "result-panel correct" : "result-panel wrong"}>
      <h3>{result.isCorrect ? "回答正确" : "回答错误"}</h3>
      <p>得分：{result.score}</p>
      <p>你的答案：{result.response.join(", ")}</p>
      <p>正确答案：{result.correct.join(", ")}</p>
      <p>{result.explanation}</p>
    </section>
  );
}

function AttemptsPage({ repository, refreshKey }: { repository: QuestionRepository; refreshKey: number }) {
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [onlyWrong, setOnlyWrong] = useState(false);
  useEffect(() => {
    void repository.listAttempts({ onlyWrong }).then(setAttempts);
  }, [repository, refreshKey, onlyWrong]);
  return (
    <section className="page">
      <PageTitle title="作答记录" subtitle="查看本地提交记录和错题。" />
      <div className="toolbar">
        <label className="check-row"><input type="checkbox" checked={onlyWrong} onChange={(event) => setOnlyWrong(event.target.checked)} />只看错题</label>
      </div>
      <div className="list-panel">
        {attempts.map((attempt) => (
          <article className="row-card" key={attempt.id}>
            <div>
              <h3>{attempt.questionTitle}</h3>
              <p>{attempt.submittedAt} · 耗时 {attempt.timeSpentSeconds}s</p>
              <div className="chips"><span>{attempt.isCorrect ? "正确" : "错误"}</span><span>得分 {attempt.score}</span><span>答案 {attempt.response.join(", ")}</span></div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function SettingsPage({ repository, reload }: { repository: QuestionRepository; reload: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const exportData = async () => {
    const data = await repository.exportQuestionBank();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `quiz-core-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const importData = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as QuestionBankExport;
      await repository.importQuestionBank(data);
      setMessage(`已导入 ${data.questions.length} 道题目`);
      reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  };
  return (
    <section className="page">
      <PageTitle title="设置" subtitle="本地数据可能因清理站点数据而丢失，请定期导出备份。" />
      {message && <div className="notice">{message}</div>}
      <div className="settings-grid">
        <button className="primary" onClick={() => confirm("导出文件包含答案和解析，确认导出？") && void exportData()}><Download size={16} />导出题库 JSON</button>
        <label className="file-button"><FileUp size={16} />导入题库 JSON<input type="file" accept="application/json,.json" onChange={(event) => void importData(event.target.files?.[0])} /></label>
        <button onClick={() => confirm("确认清空当前浏览器内的全部题库、素材和作答记录？") && void repository.clearAllData().then(() => { setMessage("本地数据已清空"); reload(); })}><Trash2 size={16} />清空本地数据</button>
        <button onClick={() => confirm("确认重置两道示例题？") && void repository.resetSeedData().then(() => { setMessage("示例数据已重置"); reload(); })}><RefreshCw size={16} />重置示例数据</button>
      </div>
    </section>
  );
}

function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="page-title">
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

function QuickLink({ route, title, icon: Icon }: { route: Route; title: string; icon: typeof Library }) {
  return <a className="quick-link" href={`#/${route}`}><Icon size={22} />{title}</a>;
}

function useHashRoute(): Route {
  const read = () => {
    const value = window.location.hash.replace("#/", "") as Route;
    return routes.some((route) => route.id === value) ? value : "dashboard";
  };
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const onHash = () => setRoute(read());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

function statusLabel(status: QuestionStatus): string {
  return status === "draft" ? "草稿" : status === "published" ? "已发布" : "已归档";
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
