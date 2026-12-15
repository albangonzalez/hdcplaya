import {
  settingsCollection,
  settingValues,
  type SettingName,
  type SettingValues,
} from "@/models/setting"

export async function getSettings<K extends SettingName>(names: readonly K[]) {
  const rows = await settingsCollection().find({ name: { $in: names } }).toArray()
  const values = new Map(rows.map(({ name, value }) => [name, value]))
  const result = {} as Pick<SettingValues, K>
  for (const name of names) {
    const parsed = settingValues.shape[name].safeParse(values.get(name))
    if (!parsed.success) throw new Error(`Missing or invalid setting: ${name}`)
    result[name] = parsed.data
  }
  return result
}

export async function getSetting<K extends SettingName>(name: K) {
  return (await getSettings([name]))[name]
}

export async function updateSetting<K extends SettingName>(name: K, value: SettingValues[K]) {
  const parsed = settingValues.shape[name].parse(value)
  const result = await settingsCollection().updateOne(
    { name },
    { $set: { value: parsed, updatedAt: new Date() } }
  )
  if (!result.matchedCount) throw new Error(`Missing setting: ${name}`)
}
