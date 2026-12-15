import { getMongoClient } from "@/lib/mongodb"
import { getSettings } from "@/lib/data/settings"
import { ensureSettingsIndex, settingsCollection, settingValues } from "@/models/setting"

async function seedSettings() {
  const names = settingValues.keyof().options
  const collection = settingsCollection()
  const existing = await collection.find({ name: { $in: names } }).toArray()
  const values = settingValues.parse({
    MAIL_FROM_NAME: process.env.MAIL_FROM_NAME,
    MAIL_FROM_EMAIL: process.env.MAIL_FROM_EMAIL,
    ...Object.fromEntries(existing.map(({ name, value }) => [name, value])),
  })

  await ensureSettingsIndex()
  const now = new Date()
  let created = 0
  for (const name of names) {
    const result = await collection.updateOne(
      { name },
      { $setOnInsert: { name, value: values[name], createdAt: now, updatedAt: now } },
      { upsert: true }
    )
    created += result.upsertedCount
  }
  await getSettings(names)
  console.log(`Settings: ${created} created, ${names.length - created} already present.`)
}

seedSettings()
  .catch((error) => {
    console.error("Unable to seed sender settings", error)
    process.exitCode = 1
  })
  .finally(() => getMongoClient().close())
