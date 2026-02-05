
/**
 * Google Apps Script for Backend - Barra 年年好市集 (V1.9 修正重複與日期格式)
 */

var SETTLEMENT_SHEET_NAME = "結算彙總";

function doGet(e) {
  try {
    var action = (e.parameter.action || "").toString().trim();
    var targetId = (e.parameter.targetSpreadsheetId || "").toString().trim();
    var dateStr = (e.parameter.date || "").toString().trim();

    if (action === 'ping') return ContentService.createTextOutput("pong").setMimeType(ContentService.MimeType.TEXT);
    
    if (action === 'get_data') {
      if (!dateStr) return ContentService.createTextOutput(JSON.stringify({ error: "Missing date" })).setMimeType(ContentService.MimeType.JSON);
      var ss = targetId ? SpreadsheetApp.openById(targetId) : SpreadsheetApp.getActiveSpreadsheet();
      var sheet = ss.getSheetByName(dateStr);
      if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
      
      var data = sheet.getDataRange().getValues();
      var timezone = ss.getSpreadsheetTimeZone();
      var jsonData = [];
      
      for (var i = 1; i < data.length; i++) {
        var row = data[i];
        if (!row[11]) continue; 
        
        jsonData.push({
          date: Utilities.formatDate(new Date(row[0]), timezone, "yyyy-MM-dd"),
          time: (row[1] instanceof Date) ? Utilities.formatDate(row[1], timezone, "HH:mm:ss") : row[1].toString(),
          type: row[2].toString(),
          item: row[3].toString(),
          receiptTotal: Number(row[4]) || 0,
          tokens: Number(row[5]) || 0,
          amount: Number(row[6]) || 0,
          paymentMethod: row[7].toString(),
          received: Number(row[8]) || 0,
          change: Number(row[9]) || 0,
          staffName: row[10].toString(),
          id: row[11].toString(),
          isSyncedToCloud: true,
          isVoid: row[3].toString().indexOf("【撤銷】") !== -1
        });
      }
      return ContentService.createTextOutput(JSON.stringify(jsonData)).setMimeType(ContentService.MimeType.JSON);
    }
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(15000); 
  try {
    var data = JSON.parse(e.postData.contents);
    var targetId = (data.targetSpreadsheetId || "").toString().trim();
    var ss = (targetId && targetId.length > 5) ? SpreadsheetApp.openById(targetId) : SpreadsheetApp.getActiveSpreadsheet();
    var timezone = ss.getSpreadsheetTimeZone();
    
    var dateStr = data.date || Utilities.formatDate(new Date(), timezone, "yyyy-MM-dd");
    var sheet = checkAndCreateSheet(ss, dateStr);
    
    // 1. 處理撤銷邏輯
    if (data.action === 'void') {
      var vals = sheet.getDataRange().getValues();
      var originalRow = null;
      for (var i = 1; i < vals.length; i++) {
        if (vals[i][11].toString() === data.id.toString()) {
          originalRow = vals[i];
          break;
        }
      }
      if (originalRow) {
        var voidTime = Utilities.formatDate(new Date(), timezone, "HH:mm:ss");
        // 強制轉換日期格式為 yyyy-MM-dd 防止出現 "2026年2月5日" 這種本地化格式
        var formattedDate = Utilities.formatDate(new Date(originalRow[0]), timezone, "yyyy-MM-dd");
        
        sheet.appendRow([
          formattedDate, 
          voidTime, 
          originalRow[2], 
          "【撤銷】" + (data.reason || "無原因") + " | " + originalRow[3],
          -(Number(originalRow[4])||0), 
          -(Number(originalRow[5])||0), 
          -(Number(originalRow[6])||0),
          originalRow[7], 
          -(Number(originalRow[8])||0), 
          -(Number(originalRow[9])||0), 
          data.staffName || originalRow[10], 
          data.newId || ("VOID-" + Date.now()) // 優先使用前端傳入的 ID 以便同步
        ]);
        return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
      }
      // 如果沒找到原始列也該結束，避免執行下方的 standard append
      return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Original transaction not found' })).setMimeType(ContentService.MimeType.JSON);
    }

    // 2. 一般流水寫入
    sheet.appendRow([
      data.date, data.time, data.type, data.item,
      data.receiptTotal || 0, data.tokens || 0, data.amount || 0,
      data.paymentMethod || 'N/A', data.received || 0, data.change || 0,
      data.staffName || '未指定', data.id
    ]);

    // 3. 特殊邏輯：如果是「結算類型」，額外寫入「結算彙總」分頁
    if (data.type === 'SETTLE' && data.settlementData) {
      var settleSheet = checkAndCreateSettlementSheet(ss);
      var s = data.settlementData;
      settleSheet.appendRow([
        data.date,
        data.time,
        data.staffName || '未指定',
        s.systemCash || 0,
        s.actualCash || 0,
        s.systemEpay || 0,
        s.actualEpay || 0,
        s.systemCredit || 0,
        s.actualCredit || 0,
        s.tokensRemaining || 0,
        s.variance || 0,
        data.item
      ]);
    }
    
    return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function checkAndCreateSheet(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    var headers = ['日期', '時間', '類型', '項目', '消費收據金額', '代幣變動', '應付金額', '支付方式', '實收', '找續', '員工/經辦', '交易ID'];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#FDEEE1');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function checkAndCreateSettlementSheet(ss) {
  var sheet = ss.getSheetByName(SETTLEMENT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SETTLEMENT_SHEET_NAME);
    var headers = [
      '結算日期', '時間', '經辦員工', 
      '系統現金', '實際現金', 
      '系統電子', '實際電子', 
      '系統信用卡', '實際信用卡', 
      '剩餘代幣', '總盈虧(差異)', '備註'
    ];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#E2F3EB').setFontColor('#065F46');
    sheet.setFrozenRows(1);
    sheet.getRange("D:K").setNumberFormat("#,##0.0");
  } else {
    var headers = [
      '結算日期', '時間', '經辦員工', 
      '系統現金', '實際現金', 
      '系統電子', '實際電子', 
      '系統信用卡', '實際信用卡', 
      '剩餘代幣', '總盈虧(差異)', '備註'
    ];
    var currentHeaders = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    if (currentHeaders.indexOf('剩餘代幣') === -1) {
       sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
  }
  return sheet;
}
