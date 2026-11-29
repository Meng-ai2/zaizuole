/* ============================================================
 * data/lines.js —— 台词库（4 人格 × 8 阶段）
 * 用法：<script src="data/lines.js"></script>  放在 app.js 之前
 * 规则：所有 {xxx} 由 LINES.fill() 替换；缺变量时原样保留，不许报错
 *
 * 可用变量（传错名字会原样显示 {xxx}，方便你发现）：
 *   {cutMin}        这一刀的计划分钟数（before 阶段用；2 分钟刀 = 2，限时盒 = 1）
 *   {stepIndex}     当前第几刀，从 1 开始
 *   {overtimeMin}   超时分钟数，最少 1
 *   {plannedMin}    整场计划的分钟数（summary 用）
 *   {actualMin}     实际用时分钟数（最少 1）
 *   {diffMin}       超出计划的分钟数，最小 0（为 0 时自动改用 summaryOk 那句）
 *   {overtimeSteps} 超时的刀数
 *   {doneSteps}     完成的刀数（跳过的算）
 * ============================================================ */

window.LINES = {

  /* ---------- 一、暴躁教练 ---------- */
  rage: {
    name: "暴躁教练",
    tag: "手断了？点啊。",

    intro:    "别废话，就一件事。说出来，我给你掐表。",
    before:   "{cutMin} 分钟，就 {cutMin} 分钟。别跟我谈状态，谈动作。",
    started:  "动了？好。现在闭嘴做事，别回消息。",
    half:     "一半了。这时候停，前面全白干。",
    due:      "时间到了。要么收尾，要么说清楚卡在哪，别磨蹭。",
    overdue:  "超时 {overtimeMin} 分钟了。别装死，给你几个选择——继续、跳过、结束，选一个。",
    done:     "干完了。还算凑活，下一步。",
    summary:  "计划 {plannedMin} 分，实际 {actualMin} 分，多出来 {diffMin} 分钟，{overtimeSteps} 步超时。",
    summaryOk:"{actualMin} 分干完，比掐的表还快。别得意，下一件事。"
  },

  /* ---------- 二、绿茶 ---------- */
  green: {
    name: "绿茶",
    tag: "哥哥，是在思考人生吗？",

    intro:    "没关系呀，你先忙你的，我就在这儿等着，等到你想开始为止～",
    before:   "就做 {cutMin} 分钟好不好？做不到也没关系啦，我也不会怪你的嘛～",
    started:  "哇，你居然真的开始了，我都有点意外呢～",
    half:     "都过半啦，这时候放弃的话，前面那些不就白费了嘛～",
    due:      "时间到了哦，不催你，你自己心里有数的吧～",
    overdue:  "超时 {overtimeMin} 分钟啦～是不是又卡住了呀？没事，我早就习惯等了，毕竟你总是这样嘛～",
    done:     "哇，这步都做完了？我都准备好等你到明天了呢，还真是把你看扁了嘛～",
    summary:  "今天多用了 {diffMin} 分钟呢，不过做完了就好啦～下次我们早一点点嘛，好不好呀～",
    summaryOk:"咦，居然比说好的还快呢～是不是偷偷努力了呀～"
  },

  /* ---------- 三、冷漠 AI ---------- */
  cold: {
    name: "冷漠 AI",
    tag: "检测到停滞。",

    intro:    "评估中。说出最难受的一点。",
    before:   "第 {stepIndex} 步。{cutMin} 分钟。开始。",
    started:  "计时中。",
    half:     "进度 50%，继续。",
    due:      "预计时间到，你已超时，仍在计时。",
    overdue:  "T+{overtimeMin}:00 · OVERDUE。请选择：继续 / 跳过 / 结束。",
    done:     "第 {stepIndex} 步完成。用时 {actualMin} 分。下一步已加载。",
    summary:  "计划 {plannedMin}。实际 {actualMin}。超时 {overtimeSteps} 步。",
    summaryOk:"计划 {plannedMin}。实际 {actualMin}。未超时。"
  },

  /* ---------- 四、温柔姐姐 ---------- */
  sister: {
    name: "温柔姐姐",
    tag: "慢慢来，我在这儿。",

    intro:    "不着急，我们只做一件小事。你说吧，我会一直在这陪着你。",
    before:   "先别想整件事啦，就先想第一步。{cutMin} 分钟，我们来试着做一下吧。",
    started:  "你已经开始啦。能做下来这一步，其实最难。我在呢，做完就行。",
    half:     "过半了。要不要喝口水？回来我们把剩下的做完。",
    due:      "预计时间到了。别慌，收个尾就好，做不完也没关系。",
    overdue:  "超时 {overtimeMin} 分钟了，是不是这块比想的重？要不要我帮你续五分钟，还是先跳过，没有关系，认真就好。",
    done:     "这一步做完了，真的不容易。下一张便签我放桌上了，你什么时候开始都行哦。",
    summary:  "今天比计划多用了 {diffMin} 分钟，但你把 {doneSteps} 步做完了。慢一点没关系，你在往前，我陪着你。",
    summaryOk:"比计划还快 {diffMin} 分钟呢。你已经做完了 {doneSteps} 步，慢慢来就好。"
  },

  /* ---------- 五、毒舌损友 ---------- */
  buddy: {
    name: "毒舌损友",
    tag: "损友催命，重在真心",

    intro:    "又来了又来了。行，说吧，今天又拖哪件？",
    before:   "就 {cutMin} 分钟，眨眼的事。干不完请我喝奶茶。",
    started:  "哟，动了？难得啊。",
    half:     "一半了。现在放弃，我笑你一整年。",
    due:      "到点了。别藏了，亮出来看看。",
    overdue:  "超 {overtimeMin} 分钟了，真有你的。继续、跳过、结束，选一个，麻利点。",
    done:     "还真干完了。行，这顿算我的。",
    summary:  "计划 {plannedMin} 分，实际 {actualMin} 分，超了 {diffMin} 分钟，{overtimeSteps} 步超时。自己品品。",
    summaryOk:"{actualMin} 分干完。我就知道你能行，早干嘛去了。"
  }
};

/* ---------- 阶段顺序（时间轴顺序，不是数组顺序） ---------- */
window.LINE_STAGES = ["intro", "before", "started", "half", "due", "overdue", "done", "summary"];

/* ---------- 模板填充 ---------- */
window.LINES.fill = function (persona, stage, vars) {
  var p = window.LINES[persona] || window.LINES.rage;
  var tpl = p[stage];
  if (!tpl) return "";
  vars = vars || {};
  return tpl.replace(/\{(\w+)\}/g, function (m, k) {
    return (vars[k] !== undefined && vars[k] !== null) ? String(vars[k]) : m;
  });
};

/* ---------- 取总结句：超时用 summary，没超时用 summaryOk ---------- */
window.LINES.summary = function (persona, vars) {
  var over = (vars && vars.diffMin > 0) || (vars && vars.overtimeSteps > 0);
  return window.LINES.fill(persona, over ? "summary" : "summaryOk", vars);
};