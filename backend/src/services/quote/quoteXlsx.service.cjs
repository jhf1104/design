const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const { root } = require("../../config/env.cjs");
const { sendJson } = require("../../utils/http.cjs");
const { safeJoin, localUrlToAbsolutePath } = require("../../utils/pathGuard.cjs");
const { outputsDir, ensureOutputsDir, stampName } = require("../file/outputStore.cjs");

const templateFile = path.join(root, "templates", "sales-contract-template.xlsx");
const imageExts = new Set(["png", "jpg", "jpeg", "webp"]);

function textValue(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value.text) return String(value.text);
  if (Array.isArray(value.richText)) return value.richText.map((item) => item.text || "").join("");
  return String(value);
}

function cloneStyle(style) {
  return JSON.parse(JSON.stringify(style || {}));
}

function money(numberValue) {
  const value = Number(numberValue || 0);
  return Number.isFinite(value) ? value : 0;
}

function normalizeProduct(product) {
  const qty = Math.max(0, Number(product.qty || 0));
  const price = money(product.factoryPrice ?? product.price ?? 0);
  return {
    image: product.quoteImage || product.whiteImage || product.img || "",
    name: product.name || "",
    model: product.model || product.sku || "",
    spec: product.size || product.spec || "",
    color: product.color || "",
    qty,
    unit: product.unit || "套",
    price,
    subtotal: qty * price,
    remark: product.note || product.remark || "",
  };
}

function clearWorksheetImages(workbook, sheet) {
  if (Array.isArray(workbook.media)) workbook.media = [];
  if (sheet._media) sheet._media = [];
  if (sheet._background) sheet._background = undefined;
  if (sheet._image) sheet._image = undefined;
  if (sheet.model) {
    sheet.model.media = [];
    delete sheet.model.background;
  }
  if (workbook.model) workbook.model.media = [];
}

function isAllowedImageFile(file) {
  const resolved = path.resolve(file);
  const ext = path.extname(resolved).slice(1).toLowerCase();
  if (!imageExts.has(ext)) return false;
  const allowedRoots = [
    path.join(root, "assets", "products"),
    path.join(root, "assets", "brand"),
    path.join(root, "storage", "uploads"),
    path.join(root, "storage", "outputs"),
    path.join(root, "outputs"),
  ];
  return allowedRoots.some((allowedRoot) => resolved === allowedRoot || resolved.startsWith(allowedRoot + path.sep));
}

function resolveImagePath(rawPath) {
  if (!rawPath) return null;
  const raw = String(rawPath).trim();
  let file = null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith("/")) {
    file = localUrlToAbsolutePath(raw);
  } else {
    file = safeJoin(root, raw);
  }
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return null;
  if (!isAllowedImageFile(file)) return null;
  return file;
}

function applyThinBorder(cell) {
  cell.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    left: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "thin", color: { argb: "FF000000" } },
    right: { style: "thin", color: { argb: "FF000000" } },
  };
}

function rowValuesForSheet(product) {
  return ["", product.name, product.model, product.spec, product.color, product.qty, product.unit, product.price, product.subtotal, product.remark];
}

function clearMergesFromRow(sheet, startRow) {
  const mergeKeys = Object.keys(sheet._merges || {});
  for (const key of mergeKeys) {
    const merge = sheet._merges[key];
    const top = merge.top || merge.model.top;
    const bottom = merge.bottom || merge.model.bottom;
    if (bottom >= startRow || top >= startRow) {
      try {
        sheet.unMergeCells(merge.range);
      } catch {}
    }
  }
}

function trimRowsAfter(sheet, lastRow) {
  if (Array.isArray(sheet._rows) && sheet._rows.length > lastRow) {
    sheet._rows.length = lastRow;
  }
  if (sheet.model && Array.isArray(sheet.model.rows)) {
    sheet.model.rows = sheet.model.rows.filter((row) => row && row.number <= lastRow);
  }
}

async function exportQuoteXlsx(req, res) {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const bodyText = Buffer.concat(chunks).toString("utf8");
    const payload = bodyText ? JSON.parse(bodyText) : {};
    const products = Array.isArray(payload.products) ? payload.products : [];
    const selected = products.map(normalizeProduct).filter((item) => item.qty > 0);
    if (!selected.length) return sendJson(res, 400, { ok: false, error: "请先选择家具后再导出报价清单。" });
    if (!fs.existsSync(templateFile)) return sendJson(res, 500, { ok: false, error: `模板不存在：${templateFile}` });

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templateFile);
    const sheet = workbook.worksheets[0];
    if (!sheet) return sendJson(res, 500, { ok: false, error: "模板缺少工作表。" });
    sheet.name = "销售合同";
    clearWorksheetImages(workbook, sheet);

    sheet.columns = [
      { width: 15.06 },
      { width: 13.53 },
      { width: 7.47 },
      { width: 16.26 },
      { width: 15.64 },
      { width: 5.55 },
      { width: 7.08 },
      { width: 9.85 },
      { width: 9.89 },
      { width: 13.67 },
    ];
    sheet.getRow(1).height = 26;
    sheet.getRow(2).height = 20.4;
    sheet.getRow(2).hidden = true;
    sheet.getRow(3).height = 27;

    const templateTitle = textValue(sheet.getCell("A1").value) || "陕西熊一系统家具有限公司销售合同";
    const templateContract = textValue(sheet.getCell("A2").value) || "合   同:";
    sheet.getCell("A1").value = templateTitle;
    sheet.getCell("A2").value = templateContract;
    const templateHeaders = Array.from({ length: 10 }, (_, idx) => textValue(sheet.getCell(3, idx + 1).value).trim());
    const headers = templateHeaders.every(Boolean)
      ? templateHeaders
      : ["图片", "品名", "型号", "规格", "颜色", "数量", "单位", "出厂价", "小计金额", "备注"];
    headers.forEach((name, index) => { sheet.getCell(3, index + 1).value = name; });

    const detailTemplateRow = 4;
    let totalTemplateRow = 5;
    for (let row = 4; row <= sheet.rowCount; row += 1) {
      if (textValue(sheet.getCell(row, 1).value).includes("合计")) {
        totalTemplateRow = row;
        break;
      }
    }

    const detailStyles = [];
    const totalStyles = [];
    for (let column = 1; column <= 10; column += 1) {
      detailStyles.push(cloneStyle(sheet.getCell(detailTemplateRow, column).style));
      totalStyles.push(cloneStyle(sheet.getCell(totalTemplateRow, column).style));
    }

    clearMergesFromRow(sheet, detailTemplateRow);
    const rowsToRemove = Math.max(0, sheet.rowCount - detailTemplateRow + 1);
    if (rowsToRemove > 0) sheet.spliceRows(detailTemplateRow, rowsToRemove);

    for (let index = 0; index < selected.length; index += 1) {
      const rowIndex = detailTemplateRow + index;
      const row = sheet.getRow(rowIndex);
      row.values = rowValuesForSheet(selected[index]);
      row.height = 74;
      for (let column = 1; column <= 10; column += 1) {
        const cell = row.getCell(column);
        cell.style = cloneStyle(detailStyles[column - 1]);
      }
      row.getCell(8).numFmt = "#,##0.00";
      row.getCell(9).numFmt = "#,##0.00";
    }

    const totalRowIndex = detailTemplateRow + selected.length;
    const totalRow = sheet.getRow(totalRowIndex);
    totalRow.values = new Array(10).fill("");
    totalRow.height = 28;
    for (let column = 1; column <= 10; column += 1) {
      const cell = totalRow.getCell(column);
      cell.style = cloneStyle(totalStyles[column - 1]);
      applyThinBorder(cell);
    }
    try { sheet.unMergeCells(`A${totalRowIndex}:G${totalRowIndex}`); } catch {}
    try { sheet.unMergeCells(`H${totalRowIndex}:I${totalRowIndex}`); } catch {}
    sheet.mergeCells(`A${totalRowIndex}:G${totalRowIndex}`);
    sheet.mergeCells(`H${totalRowIndex}:I${totalRowIndex}`);
    sheet.getCell(`A${totalRowIndex}`).value = "合计（不含税）：";
    sheet.getCell(`H${totalRowIndex}`).value = selected.reduce((sum, item) => sum + item.subtotal, 0);
    sheet.getCell(`H${totalRowIndex}`).numFmt = "#,##0.00";
    sheet.getCell(`J${totalRowIndex}`).value = "元";
    trimRowsAfter(sheet, totalRowIndex);

    for (let index = 0; index < selected.length; index += 1) {
      const rowIndex = detailTemplateRow + index;
      const imagePath = resolveImagePath(selected[index].image);
      if (!imagePath) continue;
      const extension = path.extname(imagePath).slice(1).toLowerCase();
      const imageId = workbook.addImage({
        filename: imagePath,
        extension: extension === "jpg" ? "jpeg" : extension,
      });
      sheet.addImage(imageId, {
        tl: { col: 0.15, row: rowIndex - 1 + 0.15 },
        ext: { width: 90, height: 65 },
        editAs: "oneCell",
      });
    }

    ensureOutputsDir();
    const customer = String(payload.customer || "客户").replace(/[\\/:*?"<>|]/g, "-");
    const roomType = String(payload.roomType || "空间").replace(/[\\/:*?"<>|]/g, "-");
    const stamp = new Date().toISOString().slice(0, 10);
    const fileName = `销售合同-${customer}-${roomType}-${stamp}.xlsx`;
    const outputPath = path.join(outputsDir, stampName("quote-contract", "xlsx"));
    await workbook.xlsx.writeFile(outputPath);

    return sendJson(res, 200, {
      ok: true,
      url: `outputs/${path.basename(outputPath)}`,
      downloadName: fileName,
    });
  } catch (error) {
    return sendJson(res, 500, { ok: false, error: error.message || "Excel 导出失败。" });
  }
}

module.exports = {
  exportQuoteXlsx,
};
