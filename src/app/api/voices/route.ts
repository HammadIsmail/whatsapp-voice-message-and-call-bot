type UpliftVoice = {
  id: string;
  name: string;
  desc: string;
  group: string;
  gender: string;
  age: string;
  language: string;
  tags: string[];
};

const VOICES_URL = "https://docs.upliftai.org/voices.json";

export async function GET() {
  try {
    const response = await fetch(VOICES_URL, {
      next: { revalidate: 3600 },
      headers: { Accept: "application/json" },
    });

    if (!response.ok) throw new Error(`Voice catalog returned ${response.status}`);
    const catalog = (await response.json()) as UpliftVoice[];
    const voices = catalog.map(({ id, name, desc, group, gender, age, language, tags }) => ({
      id,
      name,
      description: desc,
      group,
      gender,
      age,
      accent: language,
      tags,
    }));

    return Response.json({ voices, count: voices.length, source: "live" });
  } catch (error) {
    console.error("Could not load Uplift voice catalog", error);
    const voices = [
      { id: "street-vendor", name: "Street Vendor", description: "Energetic street character.", group: "Every Walk of Life", gender: "Male", age: "Adult", accent: "Standard", tags: ["Street", "Energetic"] },
      { id: "female-narrator", name: "Female Narrator", description: "Clean documentary narration.", group: "On the Air", gender: "Female", age: "Adult", accent: "Standard", tags: ["Narration", "Professional"] },
      { id: "prime-time-anchor", name: "Prime Time Anchor", description: "Authoritative news delivery.", group: "On the Air", gender: "Male", age: "Adult", accent: "Standard", tags: ["News", "Professional"] },
      { id: "punjabi-masi", name: "Punjabi Masi", description: "Warm and earthy Punjabi character.", group: "From Every Corner", gender: "Female", age: "Young", accent: "Punjabi", tags: ["Character", "Warm"] },
      { id: "jinn", name: "Jinn", description: "Cold, philosophical dramatic voice.", group: "Only in Pakistan", gender: "Male", age: "Mythic", accent: "Standard", tags: ["Dramatic", "Mythic"] },
    ];
    return Response.json({ voices, count: voices.length, source: "fallback" });
  }
}
