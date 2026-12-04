import { ApiError, clearChat, streamChat, useChatHistory, useHealth } from "@workspace/api-client-react";
import type { ChatMessage as Message } from "@workspace/api-zod";
import { Mic, Send, Square, Trash2, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Failed, Loading, PageTitle } from "../components/ui";
import { canSpeak, useSpeaker, useVoiceInput } from "../hooks/useSpeech";
import { useI18n, type Key } from "../lib/i18n";

export function AIAssistant() {
  const history = useChatHistory();
  if (history.isError) return <Failed retry={() => history.refetch()} />;
  if (!history.data) return <Loading />;
  return <Chat saved={history.data} />;
}

function Chat({ saved }: { saved: Message[] }) {
  const { t, lang } = useI18n();
  const health = useHealth();
  const [messages, setMessages] = useState<Message[]>(saved);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const voice = useVoiceInput(lang, setInput);
  const speak = useSpeaker(lang);
  const offline = health.data?.ai === false;

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (messages.length) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  async function ask(question: string) {
    const content = question.trim();
    if (!content || busy || offline) return;
    const next: Message[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setError(null);
    setBusy(true);
    const controller = (abort.current = new AbortController());
    let answer = "";
    try {
      await streamChat(
        { language: lang, message: content },
        (delta) => {
          answer += delta;
          setMessages([...next, { role: "assistant", content: answer }]);
        },
        controller.signal,
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        const code = err instanceof ApiError ? err.code : "";
        setError(code === "ai_not_configured" ? "ai.notConfigured" : code === "rate_limited" ? "ai.rateLimited" : "common.error");
        if (!answer) {
          setMessages(messages);
          setInput(content);
        }
      }
    } finally {
      if (abort.current === controller) setBusy(false);
    }
  }

  const reset = () => {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setMessages([]);
    setError(null);
    clearChat().catch(() => setError("common.error"));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const chips: Key[] = messages.length ? ["ai.f1", "ai.f2", "ai.f3"] : ["ai.q1", "ai.q2", "ai.q3", "ai.q4"];

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <div className="flex items-start justify-between gap-3">
        <PageTitle title={t("ai.title")} note={t("ai.disclaimer")} />
        {messages.length > 0 && (
          <button className="btn btn-soft shrink-0 px-3.5" onClick={reset} aria-label={t("ai.clear")}><Trash2 className="size-4" /> <span className="max-sm:hidden">{t("ai.clear")}</span></button>
        )}
      </div>
      {offline && <p className="mb-3 rounded-xl bg-sun/20 px-4 py-3 text-sm">{t("ai.notConfigured")}</p>}

      <div className="space-y-3 pb-4" aria-live="polite">
        <p className="card w-fit max-w-[85%] py-3">{t("ai.intro")}</p>
        {messages.map((m, i) => (
          <div key={i} className={`w-fit max-w-[85%] rounded-2xl px-4 py-3 ${m.role === "user" ? "ml-auto bg-leaf-600 text-white" : "card"}`}>
            <p className="whitespace-pre-wrap break-words">{m.content}</p>
            {m.role === "assistant" && canSpeak(lang) && !(busy && i === messages.length - 1) && (
              <button className="mt-2 flex cursor-pointer items-center gap-1 text-xs font-semibold text-leaf-700" onClick={() => speak(m.content).catch(() => setError("common.error"))}>
                <Volume2 className="size-4" /> {t("ai.listen")}
              </button>
            )}
          </div>
        ))}
        {busy && messages.at(-1)?.role === "user" && <p className="text-stone-500">{t("common.loading")}</p>}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.4rem)] -mx-1 rounded-[1.75rem] bg-soil/95 px-1 pb-2 pt-2 backdrop-blur lg:bottom-0 lg:pb-4">
        {error && <p role="alert" className="mb-2 text-sm text-red-700">{t(error)}</p>}
        {!busy && !offline && (
          <div className="no-bar mb-2 flex gap-2 overflow-x-auto">
            {chips.map((k) => <button key={k} className="chip" onClick={() => void ask(t(k))}>{t(k)}</button>)}
          </div>
        )}
        <form onSubmit={submit} className="flex gap-2">
          {voice.supported && (
            <button type="button" onClick={voice.toggle} aria-pressed={voice.listening} aria-label={t("ai.voice")} title={t("ai.voice")} className={`btn size-12 shrink-0 px-0 ${voice.listening ? "animate-pulse bg-red-600" : "btn-soft"}`}>
              <Mic className="size-5" />
            </button>
          )}
          <input className="field min-w-0 rounded-full bg-white ring-1 ring-black/5" maxLength={4000} value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("ai.placeholder")} aria-label={t("ai.placeholder")} />
          {busy ? (
            <button type="button" className="btn size-12 shrink-0 px-0" onClick={() => { abort.current?.abort(); setBusy(false); }} aria-label={t("ai.stop")}>
              <Square className="size-5" />
            </button>
          ) : (
            <button className="btn size-12 shrink-0 px-0" disabled={!input.trim() || offline} aria-label={t("ai.send")}><Send className="size-5" /></button>
          )}
        </form>
      </div>
    </div>
  );
}
