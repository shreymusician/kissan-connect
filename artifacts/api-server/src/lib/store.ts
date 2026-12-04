import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import type { ChatMessage, Reply, User } from "@workspace/api-zod";
import seed from "../data/community-posts.json";

export interface UserRecord extends User {
  passwordHash: string;
  /** Raised on each password change; sessions signed with an older number stop working. */
  sessionVersion?: number;
}

export interface PostRecord {
  id: string;
  userId: string;
  author: string;
  location: string;
  category: string;
  content: string;
  likedBy: string[];
  /** Likes carried by the sample posts, which have no real users behind them. */
  baseLikes: number;
  replies: Reply[];
  createdAt: string;
}

export const CHAT_LIMIT = 40;

export interface Store {
  kind: "mongodb" | "file";
  /** Returns null when the phone number is already registered. */
  createUser(user: UserRecord): Promise<UserRecord | null>;
  userByPhone(phone: string): Promise<UserRecord | null>;
  userById(id: string): Promise<UserRecord | null>;
  updateUser(id: string, changes: Partial<UserRecord>): Promise<UserRecord | null>;
  listPosts(): Promise<PostRecord[]>;
  createPost(post: PostRecord): Promise<PostRecord>;
  toggleLike(postId: string, userId: string): Promise<PostRecord | null>;
  addReply(postId: string, reply: Reply): Promise<PostRecord | null>;
  /** Deletes only when the post belongs to the user. */
  deletePost(postId: string, userId: string): Promise<boolean>;
  getChat(userId: string): Promise<ChatMessage[]>;
  addChat(userId: string, messages: ChatMessage[]): Promise<void>;
  clearChat(userId: string): Promise<void>;
  close(): Promise<void>;
}

/** Fills in fields that older records were saved without. */
const complete = (u: UserRecord): UserRecord => ({
  ...u,
  village: u.village ?? "",
  district: u.district ?? "",
  state: u.state ?? "",
  gender: u.gender ?? "",
  dob: u.dob ?? "",
  pincode: u.pincode ?? "",
  education: u.education ?? "",
  hasFarm: u.hasFarm ?? null,
  farmSize: u.farmSize ?? null,
});

const seedPosts = (): PostRecord[] =>
  seed.map(({ likes, ...post }) => ({ ...post, userId: "", likedBy: [], baseLikes: likes }));

interface FileData {
  users: UserRecord[];
  posts: PostRecord[];
  chats: Record<string, ChatMessage[]>;
}

/** Demo mode: everything in one JSON file. Use MongoDB for real deployments. */
export async function fileStore(dir: string): Promise<Store> {
  const file = path.join(dir, "db.json");
  await mkdir(dir, { recursive: true });
  let data: FileData;
  try {
    data = JSON.parse(await readFile(file, "utf8")) as FileData;
  } catch (err) {
    // Only seed when the file does not exist: never overwrite a damaged one.
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    data = { users: [], posts: seedPosts(), chats: {} };
  }

  let queue: Promise<unknown> = Promise.resolve();
  const save = () => {
    const next = queue.then(async () => {
      await writeFile(`${file}.tmp`, JSON.stringify(data, null, 2));
      await rename(`${file}.tmp`, file);
    });
    queue = next.catch(() => {});
    return next;
  };
  const copy = <T>(value: T): T => structuredClone(value);

  const changePost = async (id: string, apply: (p: PostRecord) => void) => {
    const post = data.posts.find((p) => p.id === id);
    if (!post) return null;
    apply(post);
    await save();
    return copy(post);
  };

  return {
    kind: "file",
    async createUser(user) {
      if (data.users.some((u) => u.phone === user.phone)) return null;
      data.users.push(copy(user));
      await save();
      return user;
    },
    async userByPhone(phone) {
      const user = data.users.find((u) => u.phone === phone);
      return user ? complete(copy(user)) : null;
    },
    async userById(id) {
      const user = data.users.find((u) => u.id === id);
      return user ? complete(copy(user)) : null;
    },
    async updateUser(id, changes) {
      const user = data.users.find((u) => u.id === id);
      if (!user) return null;
      Object.assign(user, changes);
      await save();
      return complete(copy(user));
    },
    listPosts: async () => copy([...data.posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200)),
    async createPost(post) {
      data.posts.push(copy(post));
      await save();
      return post;
    },
    toggleLike: (id, userId) =>
      changePost(id, (p) => {
        p.likedBy = p.likedBy.includes(userId) ? p.likedBy.filter((u) => u !== userId) : [...p.likedBy, userId];
      }),
    addReply: (id, reply) => changePost(id, (p) => void p.replies.push(reply)),
    async deletePost(id, userId) {
      const index = data.posts.findIndex((p) => p.id === id && p.userId === userId);
      if (index < 0) return false;
      data.posts.splice(index, 1);
      await save();
      return true;
    },
    getChat: async (userId) => copy(data.chats[userId] ?? []),
    async addChat(userId, messages) {
      data.chats[userId] = [...(data.chats[userId] ?? []), ...messages].slice(-CHAT_LIMIT);
      await save();
    },
    async clearChat(userId) {
      delete data.chats[userId];
      await save();
    },
    close: async () => void (await queue),
  };
}

export async function mongoStore(uri: string): Promise<Store> {
  const connection = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 10_000 }).asPromise();
  const options = { versionKey: false as const };
  const text = { type: String, default: "" };

  const Users = connection.model<UserRecord>(
    "User",
    new mongoose.Schema<UserRecord>(
      {
        id: { type: String, required: true, unique: true },
        phone: { type: String, required: true, unique: true },
        passwordHash: { type: String, required: true },
        sessionVersion: { type: Number, default: 0 },
        name: text,
        village: text,
        district: text,
        state: text,
        gender: { type: String, default: "" as const },
        dob: text,
        pincode: text,
        education: { type: String, default: "" as const },
        hasFarm: { type: Boolean, default: null },
        farmSize: { type: Number, default: null },
        language: { type: String, enum: ["en", "hi", "kn"], default: "en" },
        crops: [String],
        savedSchemes: [String],
        createdAt: text,
      },
      options,
    ),
  );
  const Posts = connection.model<PostRecord>(
    "Post",
    new mongoose.Schema<PostRecord>(
      {
        id: { type: String, required: true, unique: true },
        userId: text,
        author: text,
        location: text,
        category: text,
        content: text,
        likedBy: [String],
        baseLikes: { type: Number, default: 0 },
        replies: [{ _id: false, id: String, author: String, content: String, createdAt: String }],
        createdAt: { type: String, index: true },
      },
      options,
    ),
  );
  const Chats = connection.model<{ userId: string; messages: ChatMessage[] }>(
    "Chat",
    new mongoose.Schema(
      { userId: { type: String, required: true, unique: true }, messages: [{ _id: false, role: String, content: String }] },
      options,
    ),
  );

  // Unique indexes must exist before the first sign-up.
  await Promise.all([Users.init(), Posts.init(), Chats.init()]);
  if ((await Posts.estimatedDocumentCount()) === 0) await Posts.insertMany(seedPosts());

  const clean = <T>(doc: unknown): T | null => {
    if (!doc) return null;
    const { _id, ...rest } = doc as Record<string, unknown>;
    return rest as T;
  };
  const user = (doc: unknown): UserRecord | null => {
    const u = clean<UserRecord>(doc);
    return u && complete(u);
  };
  const post = (doc: unknown): PostRecord | null => {
    const p = clean<PostRecord>(doc);
    return p && { ...p, userId: p.userId ?? "", location: p.location ?? "" };
  };

  return {
    kind: "mongodb",
    async createUser(record) {
      try {
        await Users.create(record);
        return record;
      } catch (err) {
        if ((err as { code?: number }).code === 11000) return null;
        throw err;
      }
    },
    userByPhone: async (phone) => user(await Users.findOne({ phone }).lean()),
    userById: async (id) => user(await Users.findOne({ id }).lean()),
    updateUser: async (id, changes) => user(await Users.findOneAndUpdate({ id }, { $set: changes }, { new: true }).lean()),
    listPosts: async () => (await Posts.find().sort({ createdAt: -1 }).limit(200).lean()).map((d) => post(d)!),
    async createPost(record) {
      await Posts.create(record);
      return record;
    },
    async toggleLike(id, userId) {
      const removed = await Posts.findOneAndUpdate({ id, likedBy: userId }, { $pull: { likedBy: userId } }, { new: true }).lean();
      return post(removed ?? (await Posts.findOneAndUpdate({ id }, { $addToSet: { likedBy: userId } }, { new: true }).lean()));
    },
    addReply: async (id, reply) => post(await Posts.findOneAndUpdate({ id }, { $push: { replies: reply } }, { new: true }).lean()),
    deletePost: async (id, userId) => (await Posts.deleteOne({ id, userId })).deletedCount === 1,
    getChat: async (userId) =>
      ((await Chats.findOne({ userId }).lean())?.messages ?? []).map(({ role, content }) => ({ role, content })),
    async addChat(userId, messages) {
      await Chats.updateOne({ userId }, { $push: { messages: { $each: messages, $slice: -CHAT_LIMIT } } }, { upsert: true });
    },
    async clearChat(userId) {
      await Chats.deleteOne({ userId });
    },
    close: () => connection.close(),
  };
}
