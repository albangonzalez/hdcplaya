import { z } from "zod"

import { getCollection } from "@/lib/mongodb"
import { nameSchema, objectIdSchema } from "./shared"

export const settingValues = z.object({
  MAIL_FROM_NAME: nameSchema,
  MAIL_FROM_EMAIL: z.string().trim().pipe(z.email()),
})

export type SettingValues = z.infer<typeof settingValues>
export type SettingName = keyof SettingValues

export const settingSchema = z.object({
  _id: objectIdSchema,
  name: settingValues.keyof(),
  value: z.union([z.string(), z.number(), z.boolean()]),
  createdAt: z.date(),
  updatedAt: z.date(),
}).refine(({ name, value }) => settingValues.shape[name].safeParse(value).success, {
  path: ["value"],
  error: "Invalid setting value",
})

export type Setting = z.infer<typeof settingSchema>
export const settingsCollection = () => getCollection<Setting>("settings")
export const ensureSettingsIndex = () =>
  settingsCollection().createIndex({ name: 1 }, { unique: true })
