==============================================================
ARCHIVAL MANAGEMENT TOOL - EXCEL MASTER FILE FORMAT
==============================================================

Required Column Headers (Row 1):
---------------------------------
The system accepts the following column names (case-insensitive):

1.  Voucher Number   (aliases: Voucher No, Voucher#, Vch No)
2.  GRN Number       (aliases: GRN No, GRN#, GRN)
3.  Invoice Number   (aliases: Invoice No, Invoice#, Inv No)
4.  Vendor Name      (aliases: Vendor, Party Name, Supplier)
5.  Amount           (aliases: Value, Total Amount, Net Amount)
6.  Transaction Date (aliases: Date, Doc Date, Voucher Date)
7.  Description      (aliases: Narration, Particulars, Remarks)
8.  Document Type    (aliases: Doc Type, Type, Voucher Type)
9.  Cost Center      (aliases: Cost Centre, CC)
10. GL Account       (aliases: GL Code, Account Code, Ledger Code)

Date Formats Accepted:
-----------------------
- DD/MM/YYYY  (e.g., 15/04/2024)
- YYYY-MM-DD  (e.g., 2024-04-15)
- Excel serial date numbers (auto-detected)

Document Types Accepted:
--------------------------
- Purchase Invoice
- Sales Invoice
- Payment Voucher
- Receipt Voucher
- Journal Voucher
- GRN
- Credit Note
- Debit Note
- Other

Rules:
------
- At least ONE of: Voucher Number, GRN Number, or Invoice Number must be filled
- Rows with no identifier fields will be skipped
- Amount should be numeric (no currency symbols)
- Blank rows are automatically skipped
- Maximum 10,000 rows per upload

Sample Data Row:
-----------------
FIN-VCH-0001 | | INV-0001 | Tech Solutions Pvt Ltd | 125000.00 | 15/04/2024 | Office supplies purchase | Purchase Invoice | CC-100 | 4010

==============================================================
