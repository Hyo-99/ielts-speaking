// Built-in burst themes, taken from the daily expression cards (Nov 2026).
// New themes can be added on the site (paste log lines or generate with AI).
const RAW = `
busy (바쁘다) | I'm a bit tied up; I've got a lot going on; I've got a lot on my plate; I'm swamped; I'm drowning in ~
but (반전·단서) | That said, ~; Not that ~, but ~; If anything, ~; It's not so much A as B; Granted, ~, but ~; The thing is, ~; That's all well and good, but ~
I think (의견 말하기) | I could be wrong, but ~; For what it's worth, ~; My gut says ~; I'm inclined to think ~; My read is (that) ~; I'd go so far as to say ~; I'd bet money (that) ~
I don't know (모른다고 말하기) | Off the top of my head, ~; Don't quote me on this, but ~; That's outside my wheelhouse; I'm drawing a blank (on ~); Your guess is as good as mine; I couldn't tell you + wh-; I wouldn't know the first thing about ~
I agree (동의하기) | You're not wrong; Where I'd agree with you is ~; That tracks; It's hard to argue with ~; I can get behind ~; I'm all for ~; A hundred percent
Let me think (생각할 시간 벌기) | I'm still processing (that); Bear with me; How do I put this?; Let me think out loud for a sec; If I'm hearing you right, ~; What I'd want to know first is ~; I don't want to give a half-baked answer, so ~
tired (피곤하다) | I'm fading; I'm not firing on all cylinders; The last thing I want to do right now is ~; I'm fried; I've hit a wall; I'm running on fumes; I'm so ~ (that) I could ~
Really? (놀람 표현) | That's news to me; Wait, since when ~?; Well, that's a first; I did not see that coming; Don't tell me ~; You mean to tell me ~?; There's no way ~
important (중요하다) | ~ is worth flagging; ~ isn't nothing; ~ goes a long way; What really matters (here) is ~; It all comes down to ~; If there's one thing ~, it's ~; ~ is make-or-break
I understand (이해했다) | I get the gist; I'm with you so far; So what you're saying is ~; It finally clicked; I've got a handle on ~; ~ isn't lost on me; Say no more
maybe (가능성 말하기) | There's an outside chance (that) ~; I wouldn't rule out ~; It could go either way; Odds are, ~; I'd be surprised if ~ (not) ~; ~ is bound to ~; It's only a matter of time before ~
try (시도하다) | dip my toe into ~; take a stab at ~; give it a whirl; It can't hurt to ~; throw ~ at the wall and see what sticks; If all else fails, ~; I've tried everything short of ~
I disagree (회의에서 반대 의견) | I'm not sure I'd go that far; I'd frame it slightly differently: ~; Devil's advocate for a sec, but ~; I'm not entirely sold on ~; Where I part ways with you is ~; I'd push back on ~; I don't think ~ holds up
so (결과·결론 말하기) | Long story short, ~; Hence the + 명사; ~, which is why ~; ~, to the point where ~; The upshot is ~; Where that leaves us is ~; The net effect is ~
Good job (칭찬하기) | You pulled it off; That's no small feat; Credit where credit's due, ~; I've got to hand it to you, ~; Talk about ~!; You knocked it out of the park; That was a masterclass in ~
sorry (사과하기) | Sorry to be a pain, but ~; I hate to ~, but ~; Apologies for the radio silence; That came out wrong; That's on me; I dropped the ball (on ~); There's no excuse for ~
very (강조하기) | ~ is no joke; ridiculously ~; ~ to no end; ~ like nobody's business; ~ is off the charts; as ~ as it gets; "~" doesn't even begin to describe it; I couldn't be more ~
Can I ask a question? (발표 후 질문하기) | This might be a naive question, but ~; I was wondering if you could speak to ~; Just to piggyback on ~, ~; Could you unpack ~ a bit?; How much of ~ is down to ~?; What would it take to ~?; I'm struggling to square ~ with ~
because (이유 말하기) | What with ~; Seeing as ~; It doesn't help that ~; Part of it is ~, and part of it is ~; The whole reason ~ is (that) ~; ~ stems from ~; ~, not least because ~; ~, the reason being (that) ~
start (시작하다) | ease into ~; Before we get into ~, ~; The first order of business is ~; get the ball rolling (on ~); get ~ off the ground; Let's jump right in; hit the ground running; from the get-go; from scratch
`;

// Accepts lines like "theme | expr; expr" or the log format "- 2026-11-07 | theme | expr; expr".
export function parseThemes(text) {
  const out = [];
  for (let line of text.split("\n")) {
    line = line.trim().replace(/^[-*]\s*/, "");
    if (!line.includes("|")) continue;
    let parts = line.split("|").map((x) => x.trim());
    if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) parts = parts.slice(1);
    if (parts.length < 2) continue;
    const targets = parts.slice(1).join("|").split(";").map((x) => x.replace(/^\(tip\)\s*/i, "").trim()).filter(Boolean);
    if (targets.length) out.push({ id: "t-" + parts[0].toLowerCase().replace(/[^a-z0-9가-힣]+/g, "-"), label: parts[0], targets });
  }
  return out;
}

export const BUILTIN_THEMES = parseThemes(RAW);
