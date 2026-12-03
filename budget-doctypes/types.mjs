/* budget-doctypes' kinds: what its three content types are handed (`docprofile`'s
 * context, as far as this module reads it), and what they read and judge. Kinds
 * only; no code. */
/** @import { ReaderView, Locate, ReadingSource, HeaderMap, CatalogueEvent, Significance, Confidence } from "../docprofile/registry.mjs" */

/**
 * A page-region marker the supplied text carries (R4, R6): `no_text_layer` on a page, or
 * `image_unread` with the region's rectangle.
 * @typedef {{ readonly page?: number | null | undefined, readonly reason?: string | undefined, readonly rect?: number[] | undefined }} BudgetMarker
 */
/**
 * One page of the supplied text (interface I2): its 0-based index, its text and its markers.
 * @typedef {{ readonly page?: number | null | undefined, readonly text?: string | null | undefined, readonly undetermined?: Array<BudgetMarker | null> | undefined }} BudgetPage
 */
/**
 * An image the PDF reader found on a page, with its rectangle (R6).
 * @typedef {{ readonly page?: number | undefined, readonly rect?: number[] | undefined }} BudgetImage
 */
/**
 * Where an OCR region was read: an IC-1 `pdf-page` reference with its rectangle in image pixels.
 * @typedef {{ readonly kind?: string | undefined, readonly ref?: string | undefined, readonly page?: number | undefined, readonly rect?: number[] | null | undefined, readonly space?: string | undefined }} OcrSource
 */
/**
 * One region of an OCR transcription: a line of text and where it was read.
 * @typedef {{ readonly text?: string | undefined, readonly source?: OcrSource | null | undefined }} OcrRegion
 */
/**
 * An OCR transcription of one page (R6): the page, the engine that read it and its regions.
 * @typedef {{ readonly page?: number | undefined, readonly engine?: string | undefined, readonly regions?: Array<OcrRegion | null> | undefined }} OcrPage
 */
/**
 * A sheet cell's reference (`office-readers` R30): an IC-1 `sheet-cell` element reference.
 * @typedef {{ readonly kind?: string | undefined, readonly ref?: string | undefined, readonly sheet?: string | number | undefined, readonly cell?: string | undefined }} CellSource
 */
/**
 * A typed cell's value as the sheet reader gives it.
 * @typedef {string | number | boolean} CellValue
 */
/**
 * One typed cell of a sheet (`office-readers` R30).
 * @typedef {{ readonly source?: CellSource | null | undefined, readonly value?: CellValue | null | undefined, readonly type?: string | null | undefined, readonly declared?: string | null | undefined }} BudgetCell
 */
/**
 * One sheet of the supplied text: its name and its typed cells (R7).
 * @typedef {{ readonly name?: string | undefined, readonly cells?: BudgetCell[] | null | undefined }} BudgetSheet
 */
/**
 * The supplied text (interface I2) as this module reads it: its container, pages, markers, images,
 * OCR transcriptions and sheets.
 * * @typedef {{ readonly container?: string | undefined, readonly document?: string | null | undefined, readonly pages?: Array<BudgetPage | null> | undefined, readonly undetermined?: Array<BudgetMarker | null> | undefined, readonly images?: Array<BudgetImage | null> | undefined, readonly ocr?: Array<OcrPage | null> | undefined, readonly sheets?: Array<BudgetSheet | null> | undefined }} BudgetSupplied
 */
/**
 * What a content type of this module is handed (`docprofile`'s context): the flattened text, the
 * fetch's headers, locator and content type, the jurisdiction view, the locator over the text and
 * the supplied text itself.
 * @typedef {{ readonly text?: string | undefined, readonly headers?: HeaderMap | undefined, readonly locator?: string | undefined, readonly content_type?: string | undefined, view?: ReaderView | null | undefined, readonly locate?: Locate | undefined, readonly supplied?: BudgetSupplied | string | null | undefined }} BudgetCtx
 */

/**
 * A figure exactly as printed (R2).
 * @typedef {Object} Figure
 * @property {string} as_read
 */
/**
 * Where a table row was read: `ctx.locate`'s answer, or an OCR region's own source.
 * @typedef {ReadingSource | OcrSource} RowSource
 */
/**
 * One row of a table (R2, R3).
 * @typedef {Object} TableRow
 * @property {string | null} label
 * @property {Figure[]} cells
 * @property {boolean} span
 * @property {RowSource | null} [source]
 * @property {string} [label_why]
 * @property {boolean} [perLine]
 */
/**
 * One table read (R2, R3, R6).
 * @typedef {Object} Table
 * @property {string | null} title
 * @property {number | null} page
 * @property {string | null} period_as_written
 * @property {string | null} scale
 * @property {string[]} columns
 * @property {TableRow[]} rows
 * @property {boolean} usable
 * @property {number} modal_share
 * @property {string | null} why
 * @property {string} method
 * @property {string} [engine]
 * @property {string} [title_why]
 * @property {string} [period_why]
 */
/**
 * An image-only table not read (R6).
 * @typedef {Object} ImageUnread
 * @property {number} page
 * @property {number[]} rect
 * @property {string} why
 */
/**
 * Chart labels set aside (R5).
 * @typedef {Object} Skipped
 * @property {number | null} page
 * @property {string[]} lines
 * @property {string} why
 */
/**
 * A page with no text layer, not read (R4, R6).
 * @typedef {Object} PageUnread
 * @property {number} page
 * @property {string} why
 */
/**
 * What `parse` gives for a PDF (R2 to R6).
 * @typedef {Object} TablesReading
 * @property {Table[]} tables
 * @property {ImageUnread[]} unread
 * @property {Skipped[]} skipped
 * @property {number[]} pages_read
 * @property {PageUnread[]} pages_unread
 * @property {string} [why]
 */

/**
 * A code read by one of the view's forms (R7).
 * @typedef {Object} CodeFormed
 * @property {string} as_written
 * @property {string} form
 * @property {string | null} scheme
 */
/**
 * A code no form of the view matches, kept as written with why (R7, R14).
 * @typedef {Object} CodeUnformed
 * @property {string} as_written
 * @property {null} form
 * @property {string} why
 */
/** @typedef {CodeFormed | CodeUnformed} Code */
/**
 * A budget line's amount: the typed cell as written (R7).
 * @typedef {Object} Amount
 * @property {CellValue | null | undefined} value
 * @property {string | null} type
 * @property {string | null} declared
 * @property {CellSource | null} source
 */
/**
 * One budget line's fields as read, before its key (R7).
 * @typedef {Object} LineFields
 * @property {Code} fund
 * @property {Code} org
 * @property {string | null} department
 * @property {Code | null} department_code
 * @property {Code | null} program
 * @property {Code | null} project
 * @property {Code | null} account
 * @property {string | null} period_as_written
 * @property {string | null} phase_as_written
 * @property {Amount} amount
 * @property {CellSource | null} source
 */
/**
 * One budget line (R7), keyed on its fund and org codes with its account, period and phase.
 * @typedef {LineFields & {key: string}} BudgetLine
 */
/**
 * A sheet or a row not read, with why (R7, R14).
 * @typedef {Object} LineUnread
 * @property {string | null} sheet
 * @property {string} why
 * @property {number} [row]
 * @property {CellSource | null} [source]
 */
/**
 * A department as a table states it for one period (R8).
 * @typedef {Object} Grouping
 * @property {string} department
 * @property {string | null} department_code
 * @property {string | null} period_as_written
 * @property {string[]} orgs
 */
/**
 * What `parse` gives for a `budget_table` (R7, R8).
 * @typedef {Object} LinesReading
 * @property {BudgetLine[]} rows
 * @property {Code[]} codes
 * @property {Grouping[]} groupings
 * @property {LineUnread[]} unread
 */

/**
 * What `detect` answers (R1, R14): a match at a confidence with its signals, or no match with why.
 * @typedef {Object} BudgetDetection
 * @property {boolean} match
 * @property {Confidence} confidence
 * @property {string[]} signals
 * @property {string} [why]
 */
/**
 * What an event of this module's assessment names (R9): the table, row and column, both figures as
 * printed, the org and period of a move, and why.
 * @typedef {Object} EventDetail
 * @property {string | undefined} [table]
 * @property {string | undefined} [row]
 * @property {number | string | undefined} [column]
 * @property {CellValue | null | undefined} [before]
 * @property {CellValue | null | undefined} [after]
 * @property {string | undefined} [org]
 * @property {string | null | undefined} [period_as_written]
 * @property {string} why
 */
/**
 * An event of `site-profiles`' catalogue with what it names (R9).
 * @typedef {CatalogueEvent & EventDetail} BudgetEvent
 */
/**
 * What an assessment confirmed unchanged (R9).
 * @typedef {Object} Confirmed
 * @property {string} kind
 * @property {number} count
 * @property {string} why
 */
/**
 * What `assess` answers (R9): events from `site-profiles`' catalogue only, or a failed read stated.
 * @typedef {Object} BudgetAssessment
 * @property {boolean | null} meaningful
 * @property {Significance | null} significance
 * @property {BudgetEvent[]} events
 * @property {Confirmed | null} confirmed
 * @property {string} why
 */
/**
 * One of this module's content types (R1): `P` is what its `parse` reads.
 * @template P
 * @typedef {Object} BudgetType
 * @property {string} key
 * @property {string} label
 * @property {number} version
 * @property {boolean} [fallback]
 * @property {string} contract
 * @property {(ctx: BudgetCtx) => BudgetDetection} detect
 * @property {(ctx: BudgetCtx) => P} parse
 * @property {(before: P | null | undefined, after: P | null | undefined) => BudgetAssessment} assess
 */
/** @typedef {BudgetType<TablesReading> | BudgetType<LinesReading>} AnyBudgetType */
/**
 * `docprofile`'s registry seam as this module calls it: one content type registered per call.
 * @typedef {(type: AnyBudgetType) => void} RegisterBudget
 */

export {};
