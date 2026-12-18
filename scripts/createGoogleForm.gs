/**
 * 《生命之旅》Google Form ＋ Google Sheet 一鍵自動建立腳本
 *
 * 使用步驟（只需 30 秒）：
 * 1. 打開 https://script.google.com/ ，按「新專案」。
 * 2. 把預設的 myFunction 刪掉，貼上這整段程式碼並按 Ctrl+S 儲存。
 * 3. 上方按「執行（Run）」並同意權限。
 * 4. 在下方「執行記錄（Execution log）」複製印出來的 NEXT_PUBLIC_GOOGLE_FORM_CONFIG=... 那一行，
 *    貼進專案根目錄的 .env.local 檔案即可！
 */
function createLifeJourneyGoogleForm() {
  var form = FormApp.create('《生命之旅》課後總結與反思收集表');
  form.setDescription('請由遊戲結束畫面自動送出，老師可於相連的 Google 試算表查看全班統計與反思。');
  form.setAllowResponseEdits(false);
  form.setCollectEmail(false);
  try {
    form.setRequireLogin(false);
  } catch (e) {
    Logger.log('提醒：學校管理員可能預設限制校內登入，請手動於表單設定關閉機構限制：' + e);
  }

  // 建立相連的 Google 試算表
  var ss = SpreadsheetApp.create('《生命之旅》全班結算與反思彙總表');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  var mc1Options = [
    'A. 先天起跑線影響最大，決定了大部分出路',
    'B. 後天時間分配與努力更重要，成功彌補先天不足',
    'C. 兩者各佔一半，要配合自身長短處制定策略',
    'D. 運氣（事件卡與骰子）影響比想像中大',
  ];

  var mc2Options = [
    'A. 非常重要，有目標才知道點分配時間與資源',
    'B. 幾重要，但中途遇到挫折要懂得調整策略',
    'C. 一般，隨遇而安跟住機會行都可以',
    'D. 唔太重要，現實中好難一早計劃好',
  ];

  var fields = [
    { key: 'classGroup', item: form.addTextItem().setTitle('班別及組別').setRequired(true), type: 'text' },
    { key: 'playerName', item: form.addTextItem().setTitle('玩家名稱').setRequired(true), type: 'text' },
    { key: 'electives', item: form.addTextItem().setTitle('中三選修科'), type: 'text' },
    { key: 'route', item: form.addTextItem().setTitle('升學／就業路線'), type: 'text' },
    { key: 'jobTitle', item: form.addTextItem().setTitle('最終職位'), type: 'text' },
    { key: 'statsSummary', item: form.addTextItem().setTitle('結算數據（總分／淨資產／Study／Mental／Exp）'), type: 'text' },
    { key: 'lifeGoal', item: form.addTextItem().setTitle('人生目標及達標情況'), type: 'text' },
    {
      key: 'mc1',
      item: form.addMultipleChoiceItem().setTitle('1. 先天開局屬性定後天時間分配對你影響更大？').setChoiceValues(mc1Options),
      type: 'mc',
      sample: mc1Options[0],
    },
    {
      key: 'mc2',
      item: form.addMultipleChoiceItem().setTitle('2. 開局看清屬性後「提前設定人生目標」，重要嗎？').setChoiceValues(mc2Options),
      type: 'mc',
      sample: mc2Options[0],
    },
    { key: 'text1', item: form.addParagraphTextItem().setTitle('3. 你在 DSE 放榜／入職時揀了哪條路或職業？點解？'), type: 'para' },
    { key: 'text2', item: form.addParagraphTextItem().setTitle('4. 你點樣靠後天努力去應對自己開局嘅強項／弱項？'), type: 'para' },
  ];

  // 自動產生預填網址以提取所有 entry.xxxxx ID
  var resp = form.createResponse();
  fields.forEach(function (f) {
    if (f.type === 'mc') {
      resp.withItemResponse(f.item.createResponse(f.sample));
    } else {
      resp.withItemResponse(f.item.createResponse('SAMPLE_' + f.key));
    }
  });

  var prefillUrl = resp.toPrefilledUrl();
  var baseUrl = prefillUrl.split('?')[0];
  var actionUrl = baseUrl.replace(/\/viewform$/, '/formResponse');

  var entries = {};
  var query = prefillUrl.split('?')[1] || '';
  var parts = query.split('&');
  var idx = 0;
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].indexOf('entry.') === 0 && idx < fields.length) {
      var entryId = parts[i].split('=')[0];
      entries[fields[idx].key] = entryId;
      idx++;
    }
  }

  var config = {
    actionUrl: actionUrl,
    viewUrl: baseUrl,
    entries: entries,
  };

  Logger.log('=== 成功建立 Google Form 與試算表！ ===');
  Logger.log('表單編輯網址：' + form.getEditUrl());
  Logger.log('學生填寫網址：' + form.getPublishedUrl());
  Logger.log('老師查看彙總試算表：' + ss.getUrl());
  Logger.log('');
  Logger.log('請複製以下這整行貼到專案 .env.local：');
  Logger.log('NEXT_PUBLIC_GOOGLE_FORM_CONFIG=' + JSON.stringify(config));
}
