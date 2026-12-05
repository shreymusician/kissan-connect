import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ChangePassword,
  ChatMessage,
  ChatRequest,
  Health,
  Login,
  NearbyPricesResponse,
  NewPost,
  NewReply,
  NewsItem,
  PincodeInfo,
  PriceMapResponse,
  Post,
  PricesResponse,
  ProfileUpdate,
  Scheme,
  Signup,
  TranslateResponse,
  User,
} from "@workspace/api-zod";

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? "request_failed");
  }
  return res.json() as Promise<T>;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) });

export const useHealth = () =>
  useQuery({ queryKey: ["health"], queryFn: () => request<Health>("/api/healthz") });

export interface PriceQuery {
  state?: string;
  /** Shows only this district's markets; give "state" with it. */
  in?: string;
  category?: string;
  /** Exact crop names joined by "|"; an empty string matches nothing. */
  only?: string;
  /** This state's rows are listed first, and within it those of "district". */
  prefer?: string;
  district?: string;
  limit?: string;
}

export const usePrices = (query: PriceQuery) => {
  const params = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => e[1] !== undefined && (e[0] === "only" || e[1] !== "")),
  );
  return useQuery({
    queryKey: ["prices", query],
    // Keeps the list on screen while a search or filter loads.
    placeholderData: keepPreviousData,
    queryFn: () => request<PricesResponse>(`/api/prices?${params}`),
  });
};

/** The price list's filters drawn as places. "mine" lists those crops first. */
export const usePriceMap = (query: { state?: string; in?: string; category?: string; only?: string; mine?: string }, enabled = true) =>
  useQuery({
    queryKey: ["prices", "map", query],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => {
      const params = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => e[1] !== undefined && (e[0] === "only" || e[1] !== "")));
      return request<PriceMapResponse>(`/api/prices/map?${params}`);
    },
  });

/** The nearest market's price for each crop. Idle while there are no crops. */
export const useNearbyPrices = (query: { only: string; state: string; district: string; lat?: string; lon?: string }) =>
  useQuery({
    queryKey: ["prices", "nearby", query],
    enabled: Boolean(query.only),
    placeholderData: keepPreviousData,
    queryFn: () => {
      const params = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])));
      return request<NearbyPricesResponse>(`/api/prices/nearby?${params}`);
    },
  });

/** Place details for a complete pincode; idle until six digits are in. */
export const usePincode = (pincode: string) =>
  useQuery({
    queryKey: ["pincode", pincode],
    enabled: /^[1-9]\d{5}$/.test(pincode),
    retry: false,
    staleTime: Infinity,
    queryFn: () => request<PincodeInfo>(`/api/pincode/${pincode}`),
  });

export const useSchemes = () =>
  useQuery({ queryKey: ["schemes"], queryFn: () => request<Scheme[]>("/api/schemes") });

/** Farm news for a place: its district's stories, then its state's, then the country's. */
export const useNews = (place: { district: string; state: string }) =>
  useQuery({
    queryKey: ["news", place.district, place.state],
    // Stories stay on screen while those for a newly found place arrive.
    placeholderData: keepPreviousData,
    queryFn: () => {
      const params = new URLSearchParams(Object.entries(place).filter(([, value]) => value));
      return request<NewsItem[]>(`/api/news?${params}`);
    },
    staleTime: 5 * 60_000,
  });

export const usePosts = () =>
  useQuery({ queryKey: ["posts"], queryFn: () => request<Post[]>("/api/community/posts") });

function usePostMutation<V>(fn: (vars: V) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ["posts"] }) });
}

const postPath = (id: string) => `/api/community/posts/${encodeURIComponent(id)}`;

export const useCreatePost = () => usePostMutation((body: NewPost) => post<Post>("/api/community/posts", body));
export const useLikePost = () => usePostMutation((id: string) => post<Post>(`${postPath(id)}/like`));
export const useDeletePost = () => usePostMutation((id: string) => request(postPath(id), { method: "DELETE" }));
export const useReply = () =>
  usePostMutation(({ id, ...body }: NewReply & { id: string }) => post<Post>(`${postPath(id)}/replies`, body));

/** The signed-in user, or null for visitors. */
export const useMe = () =>
  useQuery({
    queryKey: ["me"],
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      try {
        return await request<User>("/api/auth/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
  });

function useSession<V>(fn: (vars: V) => Promise<User>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (user) => {
      // Drop anything cached for a previous user.
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      client.setQueryData(["me"], user);
    },
  });
}

export const useSignup = () => useSession((body: Signup) => post<User>("/api/auth/signup", body));
export const useLogin = () => useSession((body: Login) => post<User>("/api/auth/login", body));

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => post("/api/auth/logout"),
    onSuccess: () => {
      client.setQueryData(["me"], null);
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    },
  });
}

export const useChangePassword = () =>
  useMutation({ mutationFn: (body: ChangePassword) => post("/api/auth/password", body) });

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    // One at a time, so quick taps cannot overwrite each other out of order.
    scope: { id: "profile" },
    mutationFn: (changes: ProfileUpdate) =>
      request<User>("/api/auth/me", { method: "PATCH", body: JSON.stringify(changes) }),
    onMutate: (changes) => {
      const previous = client.getQueryData<User>(["me"]);
      if (previous) client.setQueryData(["me"], { ...previous, ...changes });
      return { previous };
    },
    onError: (_err, _changes, context) => context?.previous && client.setQueryData(["me"], context.previous),
    onSuccess: (user) => client.setQueryData(["me"], user),
  });
}

export const useChatHistory = () =>
  useQuery({ queryKey: ["chat"], queryFn: () => request<ChatMessage[]>("/api/ai/history"), gcTime: 0 });

export const clearChat = () => request("/api/ai/history", { method: "DELETE" });

export const translateTexts = (target: string, texts: string[]) =>
  post<TranslateResponse>("/api/translate", { target, texts });

export const ttsUrl = (text: string, lang: string) => `/api/tts?${new URLSearchParams({ text, lang })}`;

/** Streams the assistant reply, calling onDelta for each chunk of text. */
export async function streamChat(body: ChatRequest, onDelta: (text: string) => void, signal?: AbortSignal) {
  const res = await fetch("/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, data.error ?? "request_failed");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      if (!event.startsWith("data: ")) continue;
      const data = JSON.parse(event.slice(6)) as { delta?: string; error?: string; done?: boolean };
      if (data.error) throw new ApiError(502, data.error);
      if (data.delta) onDelta(data.delta);
      if (data.done) return;
    }
  }
  throw new ApiError(502, "stream_interrupted");
}
