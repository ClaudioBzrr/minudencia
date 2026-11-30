import type { DemoContext } from "@/types/domain/demo";

export type DemoUserRecord = {
  id: string;
  email: string;
  name: string | null;
  active: boolean;
};

export type DemoContextRecord = Omit<DemoContext, "demoKey">;

export type IDemoRepository = {
  findUserByEmail: (email: string) => Promise<DemoUserRecord | null>;
  findContext: (userId: string) => Promise<DemoContextRecord | null>;
};
