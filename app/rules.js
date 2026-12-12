// 立案規則 v2.3（v2.2 に、光で OFF になる向きを追加）の実装（docs/protein_architecture_procedure.md §2、docs/design_system/v2/rules_v2.py の移植）。
// 規則そのものは変更しない。正本は手順書と rules_v2.py。
(function (root) {
  const GATES = ["Direct", "Conditional Unlock", "AND-like", "OR-like", "NOT-like", "Threshold"];
  const DIRECTIONS = { on: "on（入力で解除）", off: "off（入力で機能が失われる）", none: "none（OFF 状態がない）" };

  const TRIGGERS = [
    { id: "protease", family: "covalent", label: "プロテアーゼ" },
    { id: "chem_cleave", family: "covalent", label: "化学的な切断（還元・低酸素・酸）" },
    { id: "light_cleave", family: "covalent", label: "光による切断" },
    { id: "kinase", family: "kinase", label: "キナーゼ（リン酸化）" },
    { id: "sm_bridge", family: "bridge", label: "2つの部品を会合させる低分子" },
    { id: "light_dimer", family: "light_dimer", label: "光で会合する部品" },
    { id: "light_allosteric", family: "light_allo", label: "光で構造が動く部品（LOV2 など）" },
    { id: "sm_cavity", family: "cavity", label: "空洞に入る低分子" },
    { id: "sm_interface", family: "interface", label: "結合界面に入る低分子（ATP など）" },
    { id: "short_motif", family: "motif", label: "短いペプチドモチーフ" },
    { id: "designed_key", family: "key", label: "設計した key（latch を競合で置換）" },
    { id: "env_affinity", family: "env", label: "環境条件（pH、イオン、温度など）" },
    { id: "surface_antigen", family: "surface", label: "標的細胞表面の抗原" },
    { id: "surface_marker", family: "marker", label: "局在マーカー（FAP など）" },
    { id: "quantity", family: "qty", label: "量の閾値（抗原の密度など）" },
    { id: "soluble_protein", family: "sol", label: "可溶性タンパク質" },
    { id: "sm_translocation", family: "transloc", label: "低分子による局在の移行" },
  ];

  const C = {
    C0: "止める仕組みがない（常に作動する）", C1: "覆い", C2: "欠如（分割した部品）", C3: "構造の不適合",
    C4: "結合の量的不足", C5: "提示の量的不足", C6: "局在の隔離",
  };
  const D = {
    D1: "切断・修飾", D2: "橋渡し", D3: "置換", D4: "再配置", D5: "係留・濃縮", D6: "界面エネルギーの直接変化", D7: "移行",
  };
  function describe(el) {
    if (el === "C0") return C.C0;
    if (el.startsWith("NOT:")) return "入力が機能を失わせる作用（" + D[el.slice(4)] + "）";
    const m = el.match(/^(C\d)x(D\d)$/);
    return m ? C[m[1]] + " × " + D[m[2]] : el;
  }

  const alt = (els, def) => ({ els, def: !!def });
  const FAMILY_ALTS = {
    covalent: [alt(["C1xD1"], 1), alt(["C6xD1"]), alt(["C3xD1"])],
    kinase: [alt(["C1xD1"]), alt(["C3xD1"])], // 事例が少なく、既定は決められない
    bridge: [alt(["C2xD2"], 1)],
    light_dimer: [alt(["C2xD4"], 1)],
    light_allo: [alt(["C3xD4"], 1)],
    cavity: [alt(["C3xD4"], 1)],
    interface: [alt(["C4xD6"], 1)],
    motif: [alt(["C3xD4"], 1)],
    key: [alt(["C1xD3"], 1)],
    marker: [alt(["C5xD5"], 1)],
    qty: [alt(["C4xD5"], 1)],
    transloc: [alt(["C6xD7"], 1)],
  };
  const ENV = { on: [alt(["C4xD6"], 1), alt(["C3xD4"])], off: [alt(["NOT:D6"], 1)] };
  const SOL = { on: [alt(["C1xD3"], 1)], off: [alt(["NOT:D3"], 1)] };
  const SURFACE_MULTI = [alt(["C2xD5"]), alt(["C4xD5"], 1), alt(["C1xD3"])];
  const SURFACE_SINGLE_CLUSTER = [alt(["C5xD5"], 1)];
  const SURFACE_SINGLE = [alt(["C3xD4", "C6xD1"], 1), alt(["C6xD1"])];

  const ALT_NOTE = {
    C1xD1: "機能面を、名指しできる覆い（mask、latch、ポリマー）で隠す",
    C6xD1: "機能部品を、局在の信号で、働けない区画に留める",
    C3xD1: "分子の構造そのものを、機能のない形にする",
    C2xD5: "機能を担う単位を分割した部品で作り、抗原への係留で組み上げる",
    C4xD5: "各腕の結合を弱め、複数の抗原への結合の積み上げで閾値を越える",
    C1xD3: "分子内の latch を、入力との結合で置換する",
    C5xD5: "標的への固定でクラスター化する",
    C4xD6: "結合界面の親和性を、環境で直接変える",
    C3xD4: "入力の結合で、分子の構造を変える",
  };

  const E_TABLE = {
    C1xD1: "E4: 遮蔽力と、解除後の回復のバランス",
    C1xD3: "E3、E2: 競合する2状態の窓、結合の数と集中度",
    C2xD2: "E2: 会合の強さ", C2xD4: "E2: 会合の強さ", C2xD5: "E2: 会合の強さ",
    C3xD4: "E3: 競合する2状態の窓",
    C4xD5: "E1、E2: 単体の結合エネルギー（Kd）の窓、結合価",
    C4xD6: "E1、E2: 単体の結合エネルギー（Kd）の窓、結合価（親和性が切り替わる pH などの範囲）",
    C5xD5: "E2: 価数と幾何",
  };
  function eFor(el) {
    if (E_TABLE[el]) return E_TABLE[el];
    if (el.startsWith("C6")) return "未整理（C6 の設計目標は手順書の表にない）";
    if (el === "C0") return "設計目標なし（OFF 要素がないので E は決めない）";
    return "未整理（手順書の表にない）";
  }

  // 部品の種類（decision 0091 の導出表。2026-12-08 に凍結。0091 は未採択の提案）。C×D の定義から機械的に引く。
  const PART_D = {
    D1: ["cut_or_modified_site", "切断または修飾される部位"], D2: ["bridger_site", "橋渡しする分子が結合する部位"],
    D3: ["key_interface", "トリガー（key）が結合して、競合で置換する界面"], D4: ["trigger_switch", "トリガーの結合で構造が動く部位"],
    D5: ["anchor_binder", "トリガー（細胞表面の抗原など）に結合して、部品を保持するドメイン"],
    D6: ["responsive_interface", "環境（pH、イオンなど）で結合が直接変わる界面"], D7: ["translocation_receiver", "移行の信号を受けて、部品を別の区画へ動かす部分"],
  };
  const PART_C = {
    C1xD1: ["cover_covalent", "共有結合のリンカーで固定された、名指しできる覆い（mask、ポリマーなど）"],
    C1xD3: ["latch", "分子内で非共有結合により保持された latch、またはそれを保つ cage"],
    C2: ["split_half", "機能を担う単位を分割した、部品の半分"], C3: ["switchable_domain", "構造そのものが機能のない状態にあるドメイン"],
    C4: ["weakened_binder", "結合が機能に足りない強さ・時間に抑えられた結合部位"], C5: ["monovalent_presenter", "多価提示を欠いた機能部品"],
    C6: ["localization_signal", "機能できない区画に部品を留める信号"],
  };
  const RELATION = {
    C1xD1: "共有結合を切る", C6xD1: "共有結合を切る", C3xD1: "修飾・切断のあとで構造が変わる", C1xD3: "競合で置換する",
    C2xD5: "係留のあとで、部品どうしが会合する", C4xD5: "係留による結合の積み上げ", C2xD2: "橋渡し分子による会合",
    C3xD4: "構造変化", C5xD5: "係留による多価化", C4xD6: "界面エネルギーの直接変化", C6xD7: "区画の移行",
  };
  const MULTI = { C2xD5: "2つ以上", C4xD5: "2つ以上", C2xD2: "2つ" }; // D と C の部品の数（導出表の記載）
  // 表にない組は、部品を出さない（空の配列）。NOT: は C を持たないので、D の部品だけを出す。
  function partsFor(el) {
    if (el === "C0") return null;
    let m = el.match(/^NOT:(D\d)$/);
    if (m) return { d: PART_D[m[1]] && { type: PART_D[m[1]][0], note: PART_D[m[1]][1] }, c: null, relation: "入力が機能を失わせる作用", multi: null };
    m = el.match(/^(C\d)x(D\d)$/);
    if (!m || !RELATION[el]) return { d: null, c: null, relation: null, multi: null, unlisted: true };
    const c = PART_C[el] || PART_C[m[1]], d = PART_D[m[2]];
    return { d: { type: d[0], note: d[1] }, c: { type: c[0], note: c[1] }, relation: RELATION[el], multi: MULTI[el] || null };
  }

  const ACTUATORS = [
    { id: "Neutralization", a: "A1", n: 55, note: "" },
    { id: "T-cell recruitment/killing", a: "A1", n: 28, note: "" },
    { id: "Receptor signal modulation", a: "A2", n: 22, note: "A1 が9件ある。既定がずれるときは機能で決める" },
    { id: "Enzymatic activity", a: "A3", n: 10, note: "" },
    { id: "Fc effector function", a: "A4", n: 10, note: "A1 が3件ある。既定がずれるときは機能で決める" },
    { id: "Gene expression control", a: "A5", n: 3, note: "" },
  ];
  const A_NAMES = {
    A1: "結合を目的とした足場（抗体の断片、DARPin など）", A2: "天然リガンド・サイトカイン由来", A3: "触媒",
    A4: "Fc の機能", A5: "核酸への作用", A6: "細胞内シグナル伝達の成分", A7: "その他",
  };

  function product(groups) {
    return groups.reduce((acc, g) => {
      const out = [];
      acc.forEach((a) => g.forEach((b) => out.push({ els: a.els.concat(b.els), def: a.def && b.def })));
      return out;
    }, [{ els: [], def: true }]);
  }
  const uniq = (xs) => Array.from(new Set(xs));

  // input: {gate, direction, triggers:[id,...], clustering:boolean, actuator}
  function plan(input) {
    const steps = [], gaps = [], warnings = [];
    const { gate } = input; let { direction } = input;
    const trig = (input.triggers || []).map((id) => TRIGGERS.find((t) => t.id === id)).filter(Boolean);
    const act = ACTUATORS.find((a) => a.id === input.actuator);
    const result = {
      steps, gaps, warnings, candidates: [], noOff: false,
      a: act ? { cls: act.a, name: A_NAMES[act.a], n: act.n, note: act.note } : null,
    };

    if (gate === "Direct") direction = "none"; // Direct の方向は none に固定（規則は方向を使わない）
    if (gate === "Direct" || (gate === "OR-like" && direction === "none")) {
      steps.push("Step 0: Gate が " + gate + "（OFF 状態なし）なので、OFF 要素はない（C0）。Step 1〜4 を飛ばして Step 5 へ進む。");
      result.noOff = true;
      result.candidates = [{ els: ["C0"], def: true }];
      return result;
    }
    steps.push("Step 0: Gate は " + gate + "、方向は " + direction + "。OFF 要素を求める。");
    if (!trig.length) {
      warnings.push("解除する入力（トリガー）が選ばれていません。1つ以上選んでください。");
      return result;
    }
    steps.push("Step 1: 解除入力は " + trig.map((t) => t.label).join("、") + "。");

    const fams = trig.map((t) => t.family);
    const nSurf = fams.filter((f) => f === "surface").length;
    const groups = [];
    if (nSurf >= 2 || (nSurf === 1 && gate === "AND-like")) {
      groups.push(SURFACE_MULTI);
      steps.push("Step 2〜3: 膜上の抗原が2つ以上、または AND-like で1つ以上なので、まとめて1つの要素群にする（C2xD5、C4xD5、C1xD3 の3候補）。");
    } else if (nSurf === 1) {
      groups.push(input.clustering ? SURFACE_SINGLE_CLUSTER : SURFACE_SINGLE);
      steps.push("Step 2〜3: 膜上の抗原が1つの Conditional Unlock。クラスター化を" +
        (input.clustering ? "要する → C5xD5。" : "要さない → 膜に係留した因子の放出（C3xD4＋C6xD1、または C6xD1）。"));
    }
    uniq(fams).forEach((f) => {
      if (f === "surface") return;
      const label = trig.find((t) => t.family === f).label;
      let g = null;
      if (f === "env") g = ENV[direction];
      else if (f === "sol") g = SOL[direction];
      else if (f === "light_allo" && direction === "off") g = [alt(["NOT:D4"], 1)]; // v2.3
      else if (f === "marker") {
        if (input.clustering) g = FAMILY_ALTS.marker;
        else { gaps.push("「" + label + "」は、多価提示（クラスター化）を要しない場合、規則に候補がない"); return; }
      } else g = FAMILY_ALTS[f];
      if (!g || !g.length) {
        gaps.push("「" + label + "」は、方向 " + direction + " では規則に候補がない");
        return;
      }
      groups.push(g);
    });
    if (fams.length > uniq(fams).length) steps.push("Step 3: 同じ種類のトリガーが複数あるので、同じ要素にそろえる。");
    if (groups.length > 1) steps.push("Step 3: 異なる種類のトリガーの候補を組み合わせる。");

    let cands = groups.length ? product(groups) : [];
    cands.forEach((c) => (c.els = uniq(c.els)));
    const seen = new Set();
    cands = cands.filter((c) => { const k = c.els.slice().sort().join("+"); if (seen.has(k)) return false; seen.add(k); return true; });
    if (gate === "OR-like") {
      cands.push({ els: ["C0"], def: false });
      steps.push("Step 3: OR-like なので、候補に C0（独立した結合腕のどれでも作動する型）を加える。");
    }
    if (gate === "NOT-like") steps.push("Step 3: NOT-like は、入力が機能を失わせる作用（D）を NOT: を付けて書く。");
    result.candidates = cands;
    if (cands.length) {
      const hasDef = cands.some((c) => c.def);
      steps.push("Step 4: 候補は " + cands.length + " 件。" +
        (cands.length > 1 ? "1つを選ぶのは設計者の判断。" + (hasDef ? "既定は、過去の事例で最も多かったもの。" : "事例が少なく、既定は決められない。") : ""));
    }
    return result;
  }

  root.ArchRules = { GATES, DIRECTIONS, TRIGGERS, ACTUATORS, A_NAMES, C, D, ALT_NOTE, describe, eFor, partsFor, plan };
  if (typeof module !== "undefined") module.exports = root.ArchRules;
})(typeof window !== "undefined" ? window : globalThis);
