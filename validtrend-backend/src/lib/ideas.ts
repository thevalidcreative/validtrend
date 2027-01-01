import type { Status, TrendType } from "../constants.ts";

const NICHE_ANGLE: Record<string, string> = {
  beauty: "a look, product test or routine",
  books: "a scene, character or reading mood",
  business: "a lesson from running your business",
  comedy: "a situation everyone recognises",
  education: "one fact people usually get wrong",
  faith: "a short encouragement or reflection",
  fashion: "one outfit styled three ways",
  "film-tv": "a scene or character comparison",
  fitness: "one exercise, done wrong and then right",
  food: "a recipe step or taste test",
  gaming: "a clip that shows the moment",
  home: "a before and after",
  music: "a cover, loop or behind-the-scenes take",
  news: "a calm explanation of what happened",
  parenting: "a real moment from your day",
  pets: "what your pet would say about it",
  sport: "a training clip or match reaction",
  tech: "a quick demo on screen",
  travel: "a place that fits the mood",
};

const TIMING: Record<Status, string> = {
  new: "It is early. Post a quick version today and keep it simple.",
  rising: "It is climbing. Post within a day or two, before the format gets crowded.",
  peaking: "It is near its height. You need a fresh angle to stand out.",
  steady: "It is holding steady. Take the time to make a better version.",
  fading: "It is past its height. Use it only with a twist, or as a look back.",
};

/** Written templates filled with the trend's details. No AI is involved. */
export function ideasFor(trend: { type: TrendType; title: string; niche: string | null; status: Status; source: string }) {
  const title = `“${trend.title.replace(/^#/, trend.type === "hashtag" ? "#" : "")}”`;
  const angle = NICHE_ANGLE[trend.niche ?? ""] ?? "something from your own day";
  const byType: Record<TrendType, string[]> = {
    sound: [
      `Open on the result, then use ${title} under a fast cut of how you got there.`,
      `Put ${title} under ${angle}. Land the main moment on the strongest beat.`,
      `Film one still shot with ${title} and let on-screen text tell the story in three lines.`,
      `Use ${title} against its usual mood: a calm clip under a loud sound, or the other way round.`,
    ],
    video: [
      `Answer ${title} with a stitch or duet that adds the part it missed.`,
      `Remake ${title} as ${angle}, keeping the same first two seconds.`,
      `Break down why ${title} works: the hook, the turn, the ending.`,
      `Try what ${title} shows and film the honest result.`,
    ],
    hashtag: [
      `Make one post for ${title} that shows ${angle}, and say in the first line who it is for.`,
      `Watch ten posts under ${title}. Film the question none of them answered.`,
      `Turn ${title} into a three-part series, so people have a reason to follow.`,
      `Reply on camera to a real comment about ${title}.`,
    ],
    format: [
      `Use the ${title} format for ${angle}.`,
      `Keep the ${title} structure but change who tells the story.`,
      `Do ${title} in one take, with no cuts.`,
      `Flip the ending of ${title}, so regular viewers are surprised.`,
    ],
    topic: [
      `Explain ${title} in 30 seconds to someone who just heard of it.`,
      `“Three things people get wrong about” ${title}. Check each one against a good source first.`,
      `Show what ${title} means for your audience, using ${angle}.`,
      `Film a short timeline: what happened with ${title}, and what comes next.`,
    ],
  };
  return {
    timing: TIMING[trend.status],
    prompts: byType[trend.type] ?? byType.topic,
    caution:
      trend.source === "wikipedia"
        ? "People also look things up because of bad news. Check why this is trending before you post, and skip the joke if someone was hurt."
        : null,
  };
}
