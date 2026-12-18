# Listwell

Mia entered `+61 491 570 006` on one enquiry and `0491 570 006` on another. Both rows belong to the same person in this example. Amy and Leo share an email address, but they are two people. I built Listwell to make it easy to check that distinction before exporting a contact list.

[Open the live demo](https://loaff123.github.io/listwell/) · [中文版演示](https://loaff123.github.io/listwell/#zh) · [Watch the 24-second walkthrough](examples/Listwell-demo.mp4) · [Download the example workbook](examples/Studio-contacts.xlsx)

The browser and command line use the same JavaScript rules. [简体中文](#简体中文) · [All five small business demos](https://loaff123.github.io/listwell/showcase/)

Open [index.html](index.html) from a local copy. No account, server or package installation is needed. A fictional studio enquiry list loads automatically.

![Listwell showing two entries for Mia Chen and the source row retained after cleanup](examples/preview.png)

## Try the studio example

A design studio wants to follow up on 48 enquiries without contacting someone twice. This is a portfolio exercise with [invented data](examples/studio-enquiries.csv).

1. **Compare two entries.** Row 3 uses `+61 491 570 006`. Row 2 uses `0491 570 006`. After formatting, all four fields match. Listwell keeps row 2 and records the link from row 3.
2. **Check a shared address.** Select **Needs review**. Amy Wong and Leo Dunn use the same inbox. Their details differ, so both stay in the review queue.
3. **Correct one field.** Edit Asha Patel on row 5. In this example, change `@@` to `@` and save. For real contacts, confirm the value with the source first.
4. **Export Excel** to inspect the complete list. The filters only affect the preview. Use **Undo edit** on a changed row to restore its original input and run the checks again.

| Output | First pass | After the example edit |
| --- | ---: | ---: |
| Contacts | 38 | 39 |
| Review | 4 | 3 |
| Duplicates | 6 | 6 |
| Total input rows | 48 | 48 |

The first 38 include 22 unchanged entries and 16 with formatting fixes. The downloadable sample workbook shows the result after step 3. **Activity** records the latest disposition of each row. **Original** preserves the parsed input values, including extra columns. Share only the sheets the recipient should see.

## Use your own file

Import a UTF-8 CSV or TSV with column headings. If you have an Excel workbook, save the relevant sheet as CSV UTF-8 first. Select the name column, email or phone, and optionally company. The browser lets you map custom headings. Files stay on your device. Reloading clears the list and edits, so export first.

- Up to 5 MiB, 5,000 data records and 128 columns. Commas, tabs and semicolons are recognised. Row numbers are logical records after blank lines are skipped, with the header counted as 1.
- Formatting removes excess spacing, converts simple uppercase Latin names to title case, lowercases emails and standardises common Australian mobiles and landlines. Check capitalisation for names with unusual casing.
- A match requires the four mapped fields to agree after formatting, ignoring case for names and companies. Missing fields must match too. Extra columns do not participate. Two identical records could still represent different people, so inspect the duplicate sheet before reuse.
- Missing names, absent contact details, malformed addresses, unsupported phone formats and conflicting shared identifiers go to **Review**. Format checks cannot establish ownership, deliverability or permission to contact someone.
- Only the mapped fields and source row go into **Contacts**. The original CSV is never modified. Exported values are stored as text except for generated row numbers.

## Run without the interface

Use Node.js 22.19 or newer. There are no external dependencies.

```sh
node cli.js examples/studio-enquiries.csv contacts.xlsx
node cli.js examples/studio-enquiries.csv contacts-zh.xlsx --zh
node --test
node build.js
```

The CLI recognises common English and Chinese headings, prints counts as JSON and refuses to overwrite an existing file. Use the browser for custom mappings and manual corrections. The build refreshes the embedded fixture from the CSV and creates an offline single file at `dist/Listwell.html`.

- [Parsing and matching](src/clean.js) handles quoted fields and checks conflicts across the entire file before selecting duplicates.
- [Report logic](src/report.js) keeps the input separate from corrections. Each edit triggers a full recheck, including other rows that share an identifier.
- [Workbook writer](src/xlsx.js) produces a five-sheet XLSX with filters, frozen headers and literal strings. [Browser UI](src/ui.js) and [CLI](cli.js) both call it.
- [Tests](test/) cover parsing, record limits, mismatched contacts, editing, cell escaping, ZIP checksums and CLI output.

The root page uses relative assets and works on a static host such as GitHub Pages. A deployment only needs `index.html` and `src/`. Keep real customer files out of the hosting directory.

## 简体中文

同一个人用两种格式填了电话，怎么识别出来？如果两个人共用一个邮箱，又该怎么处理？我用一份[虚构的设计工作室询盘](examples/studio-enquiries.csv)做了这个例子。[在线试用](https://loaff123.github.io/listwell/#zh)，或在本地打开 [index.html](index.html)，右上角切换中文。无需安装依赖，数据只在设备上处理。[示例工作簿](examples/Studio-contacts.xlsx)展示第 3 步更正后的结果。[查看全部五个案例](https://loaff123.github.io/listwell/showcase/#zh)。

### 试用示例

1. 第 2、3 行的 Mia Chen 分别用本地格式和国际格式填写同一个号码。四个字段规范化后完全一致，联系人表保留第 2 行，重复记录表列出对应关系。
2. 点“待核实”。Amy 和 Leo 共用邮箱，但其他资料不一致，两人都留在待核实表中。
3. 在示例中编辑第 5 行 Asha Patel，把邮箱里的两个 `@` 改为一个并保存。处理真实数据时请先向来源方确认。更正后，联系人从 38 条变成 39 条，待核实从 4 条减为 3 条，重复记录仍为 6 条。可以撤销。
4. 导出 Excel。除上述三张表外，处理记录显示每行的当前结果，原始数据保留输入值和未映射的列。搜索和筛选不影响导出范围，分享前注意删除不应给对方的工作表。

### 导入和规则

- Excel 文件先将目标工作表另存为 CSV UTF-8。也可用含表头的 UTF-8 TSV 或分号分隔文本。上限为 5 MiB、5,000 行记录、128 列。跳过空行后从表头第 1 行开始计数。
- 必选姓名和至少一种联系方式，可选公司。统一多余空格、简单全大写英文姓名、邮箱大小写及常规澳洲手机和座机格式。特殊姓名大小写需复核。
- 匹配只看映射后的四个字段，空值也要相同。姓名和公司比较时忽略大小写。其他列不参与去重，使用前请检查重复记录表。
- 缺少姓名或联系方式、格式异常、同一邮箱或电话对应不同资料时，保留待核实。工具只检查格式，无法确认联系方式的归属、可达性或联系许可。
- 导出的联系人表只含映射字段和来源行号。刷新或替换名单前请导出，源文件不会被修改。

命令行与网页共用同一套规则。上方命令可直接运行，`--zh` 输出中文工作簿。命令行需要常见中英文表头，遇到自定义表头和手动修正时请使用网页。运行 `node build.js` 可生成独立离线网页。部署静态网页只需 `index.html` 和 `src/`，请勿将真实名单放入发布目录。
