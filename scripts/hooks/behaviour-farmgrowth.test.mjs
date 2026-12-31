// While the farm grows, the growth and overgrowth answers are worked out once each: the game asks for them again at every
// roll, thousands a second on fast crops. Outside that, and for anything else, the game's method answers every time.
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadHookGame } from "./game-double.mjs";

const { setup, gga, context } = await loadHookGame();
const CLASS = "scripts.ActorEvents_623";
let asked = [];
const farm = context["scripts.ActorEvents_579"];
farm._customBlock_FarmingStuffs = (what, plot) => {
    asked.push(`${what} ${plot}`);
    return what === "NextOGchance"
        ? 0.4 ** gga.FarmPlot[plot][5]
        : what === "GrowthReq"
          ? 100 + gga.FarmPlot[plot][0]
          : 7;
};
let answers = [];
(context[CLASS] ??= function () {}).prototype ??= {};
context[CLASS].prototype._customEvent_FarmingStuff = function () {
    if (this._TRIGGEREDtext === "gx") throw new Error("broken");
    for (let roll = 0; roll < 50; roll++)
        for (const plot of [0, 1, 2])
            answers.push(
                ...["GrowthReq", "NextOGchance", "GrowthRate"].map((what) =>
                    farm._customBlock_FarmingStuffs(what, plot, 0)
                )
            );
    answers.push(farm._customBlock_FarmingStuffs("OGmulti", 0), farm._customBlock_FarmingStuffs("OGmulti", 0));
    gga.FarmPlot[0][5]++; // an overgrowth, now as far as plot 1
    answers.push(farm._customBlock_FarmingStuffs("NextOGchance", 0));
};
await setup();
const run = (text) => {
    [asked, answers] = [[], []];
    gga.FarmPlot = [[0, 0, 0, 0, 1, 2], [0, 0, 0, 0, 1, 3], [5, 0, 0, 0, 1, 3]]; // prettier-ignore
    const actor = Object.create(context[CLASS].prototype);
    actor._TRIGGEREDtext = text;
    actor._customEvent_FarmingStuff();
    return answers;
};

test("the farm's growth asks for each answer once, with the same result", () => {
    const plain = run("j");
    assert.equal(asked.length, 453, "every call reaches the game outside the growth");
    assert.deepEqual(run("g"), plain);
    assert.deepEqual(asked, ["GrowthReq 0", "NextOGchance 0", "GrowthRate 0", "NextOGchance 1", "GrowthReq 2", "OGmulti 0", "OGmulti 0"]); // prettier-ignore
});

test("nothing is kept for later, also when the growth throws", () => {
    assert.throws(() => run("gx"), /broken/);
    asked = [];
    farm._customBlock_FarmingStuffs("GrowthRate", 0);
    farm._customBlock_FarmingStuffs("GrowthRate", 0);
    assert.equal(asked.length, 2);
});
