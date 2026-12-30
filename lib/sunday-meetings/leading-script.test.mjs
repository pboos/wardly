import assert from "node:assert/strict";
import test from "node:test";
import en from "./leading-copy/en.json" with { type: "json" };
import de from "./leading-copy/de.json" with { type: "json" };
import { buildLeadingScript, parseLeadingMode } from "./leading-script.ts";
import { SUNDAY_MEETING_ITEM_TYPES } from "./types.ts";

const item = (id, type, extra = {}) => ({ id, type, section: "program", orderIndex: 0, slot: null, content: null, metadata: null, personNameResolved: "Alex Example", task: null, ...extra });
const build = (items, locale = "en", extra = {}, mode) => buildLeadingScript({ meeting: { id: "meeting", type: "sacrament", items, information: null, ...extra }, mode, contentLocale: locale, hymns: [{ number: 1, title: "Example Hymn", collection: "hymns" }] });
const blocks = (script, ...sections) => script.sections
  .filter(section => sections.length === 0 || sections.includes(section.section))
  .flatMap(section => section.blocks);
const paragraphs = script => [...script.introduction, ...blocks(script).flatMap(block => block.paragraphs)];
const spans = paragraph => paragraph.kind === "rule" ? [] : paragraph.kind === "list" ? paragraph.rows.flat() : paragraph.spans;
const line = paragraph => spans(paragraph).map(span => span.text).join("");
const words = script => paragraphs(script).map(line).join("\n");

test("bundled copy shares keys and placeholders", () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) {
    const tokens = value => [...new Set(value.match(/\{\w+\}/g) ?? [])].sort();
    assert.deepEqual(tokens(de[key]), tokens(en[key]), key);
  }
});

for (const locale of ["en-US", "de-CH"]) {
  const copy = locale.startsWith("de") ? de : en;
  test(`${locale}: textless musical number speaks no other language's label`, async () => {
    const ward = locale.slice(0, 2);
    const uiLabels = await Promise.all(["en", "de", "fr", "it", "es", "pt"].filter(code => code !== ward).map(async code =>
      (await import(`../../messages/${code}.json`, { with: { type: "json" } })).default.sundayMeetings.items.musical_number));
    for (const mode of ["notes", "detailed"]) {
      const key = mode === "notes" ? "musical_number" : "musicalNumberDetailed";
      const script = build([
        item("solo", "musical_number", { content: null, personNameResolved: "Robin Example" }),
        item("empty", "musical_number", { orderIndex: 1, content: null, personNameResolved: null }),
      ], locale, {}, mode);
      const program = blocks(script, "program").flatMap(block => block.paragraphs).map(line);
      assert.equal(program[0], copy[key].replace("{detail}", "Robin Example"));
      assert.ok(program.includes(copy[key].replace("{detail}", copy.missingDetail)));
      for (const label of uiLabels) assert.ok(!words(script).includes(label), `${mode}: ${label}`);
    }
  });
}

for (const locale of ["en-US", "de-CH"]) {
  const copy = locale.startsWith("de") ? de : en;
  test(`${locale}: introduction is role list and individual visitors`, () => {
    const script = build([
      item("presiding", "presiding", { section: "participants" }),
      item("leader", "leader", { section: "participants", personNameResolved: "Robin Example" }),
      item("visitor", "visitor", { section: "participants", personNameResolved: "Taylor Example", content: "Guest role" }),
      item("visitor2", "visitor", { section: "participants", personNameResolved: "Casey Example" }),
    ], locale, { information: "Literal <text>\nNext line" });
    assert.equal(script.introduction[0].kind, "list");
    assert.equal(script.introduction[0].rows.length, 2);
    assert.equal(line(script.introduction[1]), copy.visitor);
    assert.equal(script.introduction[2].rows.length, 2);
    assert.ok(words(script).includes("Taylor Example, Guest role"));
    assert.ok(words(script).includes("Literal <text>\nNext line"));
  });
  test(`${locale}: calling blocks release first, rich lists, exact vote prose, no editorial details`, () => {
    const script = build([
      item("sustain", "sustain", { content: "New office", task: { type: "calling", title: "Other office", description: "Private editorial instruction" } }),
      item("release", "calling_release", { orderIndex: 1, personNameResolved: "Robin Example", task: { title: "Former office" } }),
      item("sustain2", "sustain", { orderIndex: 2, personNameResolved: "Taylor Example", content: "Second office" }),
    ], locale);
    const p = blocks(script, "program")[0].paragraphs;
    assert.deepEqual(p.map(entry => entry.kind), ["heading", "spoken", "list", "spoken", "heading", "spoken", "list", "spoken", "spoken", "spoken"]);
    assert.deepEqual(p.filter(entry => entry.kind === "heading").map(line), [copy.releaseHeading, copy.sustainHeading]);
    assert.equal(line(p[1]), copy.calling_release);
    assert.equal(line(p[3]), copy.releaseVote);
    assert.equal(line(p[5]), copy.callingSustainIntro);
    assert.equal(line(p[7]), copy.sustainVote);
    assert.equal(line(p[8]), copy.opposed);
    assert.equal(line(p[9]), copy.voteThanks);
    assert.equal(p[6].rows.length, 2);
    assert.equal(p[6].rows[0][0].kind, "name");
    assert.ok(words(script).includes("Robin Example: Former office"));
    assert.ok(!words(script).includes("Private editorial instruction"));
    assert.ok(!words(script).includes("Other office"));
  });
  test(`${locale}: unrelated and Aaronic rows divide calling runs`, () => {
    const script = build([
      item("a", "sustain"),
      item("custom", "custom_program", { orderIndex: 1, content: "Authored words" }),
      item("b", "calling_release", { orderIndex: 2 }),
      item("aaronic", "priesthood_aaronic_inform", { orderIndex: 3, content: "Quorum assignment" }),
      item("c", "sustain", { orderIndex: 4 }),
    ], locale);
    assert.deepEqual(blocks(script, "program", "closing").map(block => block.id), ["a", "custom", "b", "aaronic", "c", "final-wish"]);
    assert.ok(words(script).includes("Authored words"));
    assert.equal((words(script).match(/Quorum assignment/g) ?? []).length, 1);
  });
  for (const mode of ["notes", "detailed"]) {
    test(`${locale}/${mode}: welcome reasons and ordination offices come from structured details`, () => {
      const script = build([
        item("moved", "member_welcome", { task: { type: "member_welcome", title: "Alex Example", description: "Private note", details: { kind: "member_welcome", reason: "moved_in" } } }),
        item("convert", "member_welcome", { orderIndex: 1, personNameResolved: "Robin Example", metadata: { welcomed: true, welcomeReason: "recent_convert" } }),
        item("deacon", "sustain", { orderIndex: 2, task: { type: "priesthood_aaronic", details: { kind: "priesthood_aaronic", office: "deacon", firstConferral: true, ordinationYear: 2027 } } }),
        item("teacher", "sustain", { orderIndex: 3, task: { type: "priesthood_aaronic", details: { kind: "priesthood_aaronic", office: "teacher", firstConferral: false, ordinationYear: 2027 } } }),
        item("priest", "sustain", { orderIndex: 4, task: { type: "priesthood_aaronic", details: { kind: "priesthood_aaronic", office: "priest", firstConferral: false, ordinationYear: 2027 } } }),
      ], locale, {}, mode);
      const program = blocks(script, "program").map(block => block.paragraphs.map(line).join("\n"));
      const german = locale.startsWith("de");
      assert.match(program[0], german ? /Alex Example ist in unsere Gemeinde gezogen/ : /Alex Example has moved into our ward/);
      assert.match(program[1], german ? /Robin Example wurde vor Kurzem getauft/ : /Robin Example was recently baptized/);
      assert.match(program[2], german ? /Aaronische Priestertum empfängt und zum Diakon/ : /receive the Aaronic Priesthood and be ordained to the office of deacon/);
      assert.match(program[3], german ? /Alex Example zum Lehrer ordiniert/ : /Alex Example be ordained to the office of teacher/);
      assert.match(program[4], german ? /Alex Example zum Priester ordiniert/ : /Alex Example be ordained to the office of priest/);
      assert.doesNotMatch(program.join("\n"), /Private note|2027/);
      assert.equal(program[0].match(/Alex Example/g).length, 1);
    });

    test(`${locale}/${mode}: class and quorum announcements omit a second vote`, () => {
      const script = build([
        item("quorum", "priesthood_aaronic_inform", { task: { type: "calling", title: "Quorum president", description: "Private note", details: { kind: "calling", organisation: "aaronic_priesthood_quorums", role: "president", quorum: "deacons" } } }),
        item("class", "priesthood_aaronic_inform", { orderIndex: 1, task: { type: "calling", title: "Class president", details: { kind: "calling", organisation: "young_women", role: "president" } } }),
      ], locale, {}, mode);
      const [quorum, ageGroup] = blocks(script, "program").map(block => block.paragraphs.map(line));
      assert.equal(quorum.length, 1);
      assert.equal(ageGroup.length, 1);
      assert.match(quorum[0], locale.startsWith("de") ? /Kollegium bestätigt/ : /sustained in the appropriate quorum/);
      assert.match(ageGroup[0], locale.startsWith("de") ? /JD-Klasse bestätigt/ : /sustained in the appropriate Young Women class/);
      assert.doesNotMatch(words(script), /Private note|Those in favor|Those opposed|Wer dafür ist|Falls jemand dagegen ist/);
    });

    test(`${locale}/${mode}: welcome starts opening before saved items for every local meeting type`, () => {
      for (const type of ["sacrament", "fast_testimony", "ward_conference", "childrens_sacrament_presentation"]) {
        for (const items of [[], [item("saved-opening", "conductor_text", { section: "opening", content: "Saved opening text", personNameResolved: null })]]) {
          const script = build(items, locale, { type }, mode);
          const greeting = type === "fast_testimony" ? copy.fastGreeting : copy.greeting;
          const opening = script.sections.find(section => section.section === "opening");
          assert.equal(opening.title, copy.opening);
          assert.deepEqual(opening.blocks.flatMap(block => block.paragraphs).map(line), [greeting, ...(items.length ? ["Saved opening text"] : [])]);
          assert.equal(paragraphs(script).filter(paragraph => line(paragraph) === greeting).length, 1);
        }
      }
    });
    test(`${locale}/${mode}: adult priesthood proposals separate ordinary calling votes`, () => {
      const script = build([
        item("calling", "sustain", { content: "Music conductor" }),
        item("adult", "sustain", { orderIndex: 1, task: {
          id: "previously-linked-task", type: "priesthood_aaronic_adult",
          title: "Unrelated title", description: "Private detail",
        } }),
        item("release", "calling_release", { orderIndex: 2, content: "Teacher" }),
        item("adult2", "sustain", { orderIndex: 3, personNameResolved: "Robin Example",
          task: { type: "priesthood_aaronic_adult" } }),
      ], locale, {}, mode);
      assert.deepEqual(blocks(script, "program", "closing").map(block => block.id), ["calling", "adult", "release", "adult2", "final-wish"]);
      const proposal = blocks(script, "program", "closing")[1].paragraphs;
      assert.equal(proposal.length, 1);
      assert.equal(line(proposal[0]), copy.adultPriesthoodSustain.replace("{people}", "Alex Example"));
      assert.deepEqual(spans(proposal[0]).filter(span => span.kind === "name"), [{ kind: "name", text: "Alex Example" }]);
      assert.equal((line(proposal[0]).match(/\[(?:Halten Sie kurz inne\.|Pause briefly\.)\]/g) ?? []).length, 2);
      assert.equal(line(blocks(script, "program", "closing")[3].paragraphs[0]), copy.adultPriesthoodSustain.replace("{people}", "Robin Example"));
      assert.ok(words(script).includes(copy.sustainVote));
      assert.ok(words(script).includes(copy.releaseVote));
      assert.ok(!words(script).match(/Unrelated title|Private detail/));
      const missing = build([item("missing", "sustain", {
        personNameResolved: null, task: { type: "priesthood_aaronic_adult" },
      })], locale, {}, mode);
      assert.ok(spans(blocks(missing, "program")[0].paragraphs[0]).some(span => span.kind === "missing"));
    });
    test(`${locale}/${mode}: custom noncalling sustainings use neutral wording`, () => {
      const script = build([item("custom", "sustain", {
        content: "Proposed responsibility", task: { type: "custom_workflow", description: "Private editorial note" },
      })], locale, {}, mode);
      const output = words(script);
      assert.ok(output.includes(copy.sustain.replace("{people}", "Alex Example")));
      assert.ok(output.includes("Proposed responsibility"));
      assert.ok(!output.includes("Private editorial note"));
      assert.ok(output.includes(copy.sustainVote));
      assert.ok(!output.includes(copy.callingSustainIntro));
      assert.ok(!output.includes(copy.sustainHeading));
    });
    test(`${locale}/${mode}: opening and closing text, adjacent pairing and no prayer thanks`, () => {
      const hymn = item("h", "hymn", { section: "opening", slot: "opening_hymn", metadata: { hymnNumber: 1 } });
      const prayer = item("p", "prayer", { section: "opening", slot: "opening_prayer", orderIndex: 1 });
      const script = build([hymn, prayer,
        item("ch", "hymn", { section: "closing", slot: "closing_hymn", metadata: { hymnNumber: 1 } }),
        item("cp", "prayer", { section: "closing", slot: "closing_prayer", orderIndex: 1 }),
      ], locale, {}, mode);
      const output = blocks(script, "opening", "closing").flatMap(block => block.paragraphs).map(line);
      assert.deepEqual(output, mode === "notes" ? [
        copy.greeting, copy.openingHymnNotes.replace("{number}", "1").replace("{title}", "Example Hymn"),
        copy.openingPrayerNotes.replace("{people}", "Alex Example"),
        copy.closingHymnNotes.replace("{number}", "1").replace("{title}", "Example Hymn"),
        copy.closingPrayerNotes.replace("{people}", "Alex Example"), copy.finalWish,
      ] : [
        copy.greeting, copy.pair.replace("{hymn}", copy.hymnName.replace("{number}", "1").replace("{title}", "Example Hymn")).replace("{people}", "Alex Example"),
        copy.closingPair.replace("{hymn}", copy.hymnName.replace("{number}", "1").replace("{title}", "Example Hymn")).replace("{people}", "Alex Example"), copy.finalWish,
      ]);
      const separated = build([hymn, item("c", "conductor_text", { section: "opening", orderIndex: 1, content: "Saved text" }), { ...prayer, orderIndex: 2 }], locale, {}, mode);
      assert.ok(!spans(blocks(separated).find(block => block.id === "h").paragraphs[0]).some(span => span.kind === "name"));
      for (const placement of [{ section: "opening" }, { section: "program" }, { section: "closing" }, { section: "program", slot: "closing_prayer" }]) {
        const prayerScript = build([item("prayer", "prayer", placement)], locale, {}, mode);
        assert.ok(!words(prayerScript).match(/Thank you|Vielen Dank/));
      }
    });
    test(`${locale}/${mode}: musician thanks are headed role rows with assigned names only`, () => {
      for (const count of [1, 2]) {
        const musicians = ["organist", "music_conductor"].flatMap(role => Array.from({ length: count }, (_, index) => item(`${role}${index}`, role, { section: "participants", personNameResolved: `Musician ${role} ${index}` })));
        const script = build([...musicians,
          item("missing", "organist", { section: "participants", personNameResolved: null }),
          item("text", "conductor_text", { section: "closing", content: "Closing authored words", personNameResolved: null }),
          item("h", "hymn", { section: "closing", orderIndex: 1, slot: "closing_hymn", metadata: { hymnNumber: 1 } }),
          item("p", "prayer", { section: "closing", orderIndex: 2, slot: "closing_prayer" }),
        ], locale, {}, mode);
        assert.deepEqual(blocks(script, "closing").map(block => block.id), ["text", "musician-thanks", "h", ...(mode === "notes" ? ["p"] : []), "final-wish"]);
        const thanks = blocks(script, "closing")[1].paragraphs;
        assert.equal(line(thanks[0]), copy.musicHeading);
        assert.equal(thanks[1].kind, "list");
        for (const [index, role] of ["organist", "music_conductor"].entries()) {
          const expectedNames = Array.from({ length: count }, (_, i) => `Musician ${role} ${i}`).join(copy.and);
          assert.equal(thanks[1].rows[index].map(span => span.text).join(""), copy[role].replace("{people}", expectedNames));
          assert.equal(thanks[1].rows[index].filter(span => span.kind === "name").length, count);
        }
        assert.ok(!words(script).match(/Thank you|Vielen Dank/));
        const noClosing = build(musicians, locale, {}, mode);
        assert.deepEqual(blocks(noClosing, "closing").map(block => block.id), ["musician-thanks", "final-wish"]);
      }
    });
    test(`${locale}/${mode}: sacrament has a stop rule, hides assignments and controls thanks`, () => {
      const script = build([
        item("h", "hymn", { section: "sacrament", slot: "sacrament_hymn", metadata: { hymnNumber: 1 } }),
        item("blessing", "sacrament_blessing", { section: "sacrament", orderIndex: 1, personNameResolved: "Hidden Blesser", content: "Hidden details" }),
        item("passing", "sacrament_passing", { section: "sacrament", orderIndex: 2, personNameResolved: "Hidden Passer" }),
      ], locale, {}, mode);
      const sacrament = script.sections.find(section => section.section === "sacrament").blocks;
      assert.deepEqual(sacrament[0].paragraphs.map(line), mode === "notes" ? [
        copy.sacramentHymnNotes.replace("{number}", "1").replace("{title}", "Example Hymn"), copy.sacramentDistribution, "",
      ] : [copy.sacramentHymn.replace("{hymn}", copy.hymnName.replace("{number}", "1").replace("{title}", "Example Hymn")), ""]);
      assert.equal(sacrament[0].paragraphs.at(-1).kind, "rule");
      assert.equal(sacrament.length, mode === "notes" ? 1 : 2);
      if (mode === "detailed") assert.equal(line(sacrament[1].paragraphs[0]), copy.sacramentThanks);
      assert.ok(!words(script).includes("Hidden"));
      assert.ok(!words(script).match(/abwarten|Pause|Warten,|innehalten|wait/i));
    });
    test(`${locale}/${mode}: talks omit topics and thanks, hymns and musical numbers remain`, () => {
      const script = build([
        item("a", "talk", { content: "Hidden topic", task: { title: "Hidden title", description: "Hidden description" } }),
        item("b", "talk", { orderIndex: 1, personNameResolved: "Robin Example" }),
        item("h", "hymn", { orderIndex: 2, slot: "interlude", metadata: { hymnNumber: 1 } }),
        item("c", "talk", { orderIndex: 3, personNameResolved: "Taylor Example" }),
        item("music", "musical_number", { orderIndex: 4, content: "Named work", personNameResolved: null }),
        item("transition", "transition", { orderIndex: 5, personNameResolved: null }),
        item("extra-hymn", "hymn", { orderIndex: 6, metadata: { hymnNumber: 1 } }),
      ], locale, {}, mode);
      const program = blocks(script, "program");
      assert.deepEqual(program[0].paragraphs.map(line), mode === "notes" ? [copy.talk.replace("{people}", "Alex Example"), copy.talk.replace("{people}", "Robin Example")] : [copy.talksDetailed.replace("{people}", "Alex Example" + copy.and + "Robin Example")]);
      assert.equal(line(program[2].paragraphs[0]), copy[mode === "notes" ? "talk" : "talkDetailed"].replace("{people}", "Taylor Example"));
      assert.deepEqual(program[3].paragraphs.map(line), [copy[mode === "notes" ? "musical_number" : "musicalNumberDetailed"].replace("{detail}", "Named work")]);
      assert.equal(program[4].paragraphs[0].kind, "rule");
      assert.ok(!words(script).match(/Hidden|Thank you|Vielen Dank/));
      for (const hymnBlock of [program[1], program[5]]) {
        assert.deepEqual(spans(hymnBlock.paragraphs[0]).filter(span => span.kind === "emphasis").map(span => span.text), mode === "detailed" ? ["1", "Example Hymn"] : []);
      }
    });
    test(`${locale}/${mode}: final wish is always last, including without closing slots`, () => {
      assert.equal(line(paragraphs(build([], locale, {}, mode)).at(-1)), copy.finalWish);
      const script = build([item("closing", "conductor_text", { section: "closing", content: "Last saved words" })], locale, {}, mode);
      assert.equal(line(paragraphs(script).at(-1)), copy.finalWish);
    });
  }
  test(`${locale}: announcement headings identify contiguous groups and free text survives`, () => {
    const script = build([item("a", "announcement", { content: "First" }), item("b", "announcement", { orderIndex: 1, content: "Second" }), item("c", "conductor_text", { orderIndex: 2, content: "Literal <text>\nNext line" }), item("d", "announcement", { orderIndex: 3, content: "Third" })], locale);
    assert.equal(paragraphs(script).filter(p => p.kind === "heading" && line(p) === copy.announcements).length, 2);
    assert.ok(words(script).includes("Literal <text>\nNext line"));
  });
  test(`${locale}: testimony order, child baptism, all item types and no generated waits`, () => {
    const script = build(SUNDAY_MEETING_ITEM_TYPES.map((type, index) => item(type, type, { orderIndex: index, content: "Saved detail" })), locale, { type: "fast_testimony" });
    assert.ok(!words(script).match(/\{\w+\}/));
    assert.ok(paragraphs(script).every(p => ["spoken", "heading", "list", "rule"].includes(p.kind)));
    assert.ok(!words(script).match(/abwarten|Pause|Warten,|innehalten/));
    const child = build([item("child", "member_welcome", { task: { type: "child_baptism", title: "Saved task", description: "Saved description" } })], locale);
    assert.ok(words(child).includes(copy.childBaptism.replace("{people}", "Alex Example")));
    assert.ok(!words(child).includes("Saved description"));
    const testimony = build([item("program", "conductor_text", { content: "Before testimonies" }), item("closing", "conductor_text", { section: "closing", content: "After testimonies" })], locale, { type: "fast_testimony" });
    assert.deepEqual(blocks(testimony, "program", "closing").map(block => block.id), ["program", "testimony", "closing", "final-wish"]);
    assert.deepEqual(blocks(testimony, "program", "closing")[1].paragraphs.map(line), [copy.testimony, copy.testimonyThanks]);
  });
}

test("German calling prose matches the notes exactly", () => {
  assert.equal(de.calling_release, "Mit aufrichtigem Dank für den geleisteten Dienst möchten wir folgende Geschwister aus ihren Berufungen entlassen");
  assert.equal(de.callingSustainIntro, "Wir schlagen euch zur Bestätigung folgende Geschwister neu zu einem Amt vor");
  assert.equal(de.releaseVote, "Wer sich unserem Dank anschliesst, zeige es bitte durch Heben der Hand.");
  assert.equal(de.sustainVote, "Wer dafür ist, sie zu unterstützen, kann es durch Heben der Hand zeigen.");
});

test("absent optional presider is omitted and required conductor remains explicit", () => {
  const script = build([]);
  assert.equal(script.introduction[0].rows.length, 1);
  assert.equal(line(script.introduction[0]), en.leader.replace("{people}", en.missingPerson));
});

test("unknown hymns and unsupported locale retain explicit prompts; empty interlude disappears", () => {
  const script = build([item("h", "hymn", { metadata: { hymnNumber: 9999 } }), item("empty", "hymn", { slot: "interlude" })], "fr");
  assert.ok(script.notice);
  assert.ok(words(script).includes("9999"));
  assert.ok(words(script).includes(en.unknownHymn));
  assert.ok(words(script).includes(en.missingPerson));
  assert.ok(!blocks(script).some(block => block.id === "empty"));
});

test("all local types render; conferences omit local ceremony", () => {
  for (const type of ["sacrament", "ward_conference", "fast_testimony", "childrens_sacrament_presentation"]) assert.equal(build([], "en", { type }).kind, "local");
  for (const type of ["stake_conference", "general_conference"]) {
    for (const mode of ["notes", "detailed"]) {
      const script = build([], "de", { type }, mode);
      assert.equal(script.kind, "nonlocal");
      assert.ok(!JSON.stringify(script).includes(de.finalWish));
    }
  }
});

test("only exact detailed URL mode opts into detailed text; notes is the builder default", () => {
  assert.equal(build([]).mode, "notes");
  assert.equal(parseLeadingMode("detailed"), "detailed");
  for (const value of [undefined, "notes", "Detailed", "", "other", ["detailed"], ["notes", "detailed"]]) assert.equal(parseLeadingMode(value), "notes");
});

test("detailed hymn spans emphasize resolved values while missing prompts stay missing", () => {
  for (const slot of ["opening_hymn", "closing_hymn", "sacrament_hymn", "interlude", null]) {
    for (const number of [1, 9999, undefined]) {
      const script = build([item("h", "hymn", { section: slot === "interlude" || slot === null ? "program" : "opening", slot, metadata: number ? { hymnNumber: number } : null })], "en", {}, "detailed");
      const hymnBlock = blocks(script).find(block => block.id === "h");
      if (slot === "interlude" && !number) { assert.equal(hymnBlock, undefined); continue; }
      const hymnSpans = spans(hymnBlock.paragraphs[0]);
      assert.deepEqual(hymnSpans.filter(span => span.kind === "emphasis").map(span => span.text), number === 1 ? ["1", "Example Hymn"] : number ? ["9999"] : []);
      if (number !== 1) assert.ok(hymnSpans.some(span => span.kind === "missing"));
      assert.ok(!hymnSpans.some(span => span.kind === "name"));
    }
  }
});

test("requested compact German sacrament and closing wording is exact", () => {
  const script = build([
    item("h", "hymn", { section: "sacrament", slot: "sacrament_hymn", metadata: { hymnNumber: 1 } }),
    item("ch", "hymn", { section: "closing", slot: "closing_hymn", metadata: { hymnNumber: 1 } }),
    item("cp", "prayer", { section: "closing", slot: "closing_prayer", orderIndex: 1 }),
  ], "de");
  assert.deepEqual(blocks(script, "sacrament", "closing").flatMap(block => block.paragraphs).map(line), [
    "Abendmahlslied: 1 - Example Hymn",
    "Nach dem Lied werden die Priestertumsträger das Abendmahl segnen und austeilen.",
    "",
    "Schlusslied: 1 - Example Hymn",
    "Schlussgebet: Alex Example",
    "Wir wünschen euch noch einen schönen Sonntag und eine gute Woche.",
  ]);
});

test("German adult priesthood sustaining wording matches the requested proposal", () => {
  assert.equal(de.adultPriesthoodSustain, "Wir schlagen vor, dass {people} das Aaronische Priestertum empfängt und zum Priester ordiniert wird. Wer dafür ist, kann es durch Heben der Hand zeigen. [Halten Sie kurz inne.] Falls jemand dagegen ist, zeige er es. [Halten Sie kurz inne.]");
});
