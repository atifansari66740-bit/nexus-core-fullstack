import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
} from '@tanstack/react-table';
import { Download, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { INITIAL_DATA_RECORDS } from '../data/nexusData';

const EVENT_TYPES = [
  'Pipeline',
  'Inference',
  'API Request',
  'Health Check',
  'Data Sync',
  'Evaluation',
  'Access',
  'Analytics',
];

export default function DataExplorer() {
  const { showToast } = useNexus();

  const [globalFilter, setGlobalFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sorting, setSorting] = useState([]);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 5 });
  const [selectedRecord, setSelectedRecord] = useState(null);

  const columnFilters = useMemo(() => {
    const filters = [];
    if (typeFilter !== 'all') filters.push({ id: 'type', value: typeFilter });
    if (statusFilter !== 'all') filters.push({ id: 'status', value: statusFilter });
    return filters;
  }, [typeFilter, statusFilter]);

  const columns = useMemo(
    () => [
      {
        accessorKey: 'id',
        header: 'Record ID',
        cell: (info) => (
          <span className="font-mono text-xs text-nexus-accent">{info.getValue()}</span>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Event Name',
        cell: (info) => (
          <span className="font-medium text-nexus-text">{info.getValue()}</span>
        ),
      },
      {
        accessorKey: 'type',
        header: 'Event Type',
        filterFn: 'equalsString',
        cell: (info) => <span className="text-nexus-muted">{info.getValue()}</span>,
      },
      {
        accessorKey: 'source',
        header: 'Source',
        cell: (info) => <span className="text-nexus-muted">{info.getValue()}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        filterFn: 'equalsString',
        cell: (info) => <Badge>{info.getValue()}</Badge>,
      },
      {
        accessorKey: 'timestamp',
        header: 'Timestamp',
        sortingFn: (rowA, rowB) =>
          rowA.original.timestampMs - rowB.original.timestampMs,
        cell: (info) => (
          <span className="text-nexus-muted tabular-nums">{info.getValue()}</span>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: INITIAL_DATA_RECORDS,
    columns,
    state: {
      sorting,
      globalFilter,
      columnFilters,
      pagination,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const filteredRows = table.getSortedRowModel().rows;
  const totalCount = filteredRows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const currentPage = pagination.pageIndex + 1;
  const startIdx = totalCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const endIdx = Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalCount);

  const handleExportCSV = () => {
    if (!filteredRows.length) {
      showToast('No matching records to export', 'error');
      return;
    }
    const headers = ['Record ID', 'Event Name', 'Event Type', 'Source', 'Status', 'Timestamp'];
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csvRows = filteredRows.map((row) => {
      const r = row.original;
      return [r.id, r.name, r.type, r.source, r.status, r.timestamp].map(esc).join(',');
    });
    const csv = [headers.map(esc).join(','), ...csvRows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-core-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${filteredRows.length} records as CSV`);
  };

  return (
    <div className="space-y-7">
      {/* HEADER */}
      <div>
        <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
          DATA MANAGEMENT
        </div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-nexus-text mt-1.5">
          Data Explorer
        </h1>
        <p className="text-nexus-muted text-sm mt-1.5">
          Explore, inspect, filter, sort and export platform event records powered by TanStack Table.
        </p>
      </div>

      {/* TABLE CARD */}
      <div className="rounded-2xl bg-nexus-panel border border-nexus-border shadow-lg overflow-hidden">
        {/* TOOLBAR */}
        <div className="p-4 sm:p-5 border-b border-nexus-border grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-5">
            <label
              htmlFor="dataSearchInput"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Search records
            </label>
            <input
              id="dataSearchInput"
              type="search"
              value={globalFilter}
              onChange={(e) => {
                setGlobalFilter(e.target.value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
              placeholder="Search ID, event, type or source..."
              className="w-full h-10 px-3.5 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs placeholder:text-nexus-muted focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="eventTypeFilter"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Event type
            </label>
            <select
              id="eventTypeFilter"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All event types</option>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="dataStatusFilter"
              className="block text-[10px] font-bold uppercase tracking-wider text-nexus-muted mb-1.5"
            >
              Status
            </label>
            <select
              id="dataStatusFilter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
              className="nexus-select w-full h-10 px-3 rounded-xl bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">All statuses</option>
              <option value="Success">Success</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
        </div>

        {/* META BAR */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-nexus-border flex flex-wrap items-center justify-between gap-3 text-xs text-nexus-muted">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-nexus-text">
              {totalCount} {totalCount === 1 ? 'record' : 'records'}
            </span>
            <span>Click any row to inspect</span>
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-9 px-3.5 rounded-lg bg-nexus-accent/10 hover:bg-nexus-accent/20 border border-nexus-accent/35 text-nexus-accent font-semibold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        {/* TANSTACK TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse text-[13px]">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="bg-white/[0.02] border-b border-nexus-border text-[11px] font-semibold uppercase tracking-wider text-nexus-muted"
                >
                  {headerGroup.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        onClick={header.column.getToggleSortingHandler()}
                        className="px-4 py-3.5 cursor-pointer hover:text-nexus-accent select-none transition"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-nexus-accent" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="w-3.5 h-3.5 text-nexus-accent" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-50" />
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedLog(row.original)}
                    className="border-b border-nexus-border/70 last:border-b-0 hover:bg-white/[0.03] cursor-pointer"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3.5">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-nexus-muted">
                    No matching records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-nexus-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-nexus-muted">
          <span>
            {totalCount === 0
              ? 'Showing 0–0 of 0 records'
              : `Showing ${startIdx}–${endIdx} of ${totalCount} records`}
          </span>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="pageSizeSelect">Rows</label>
              <select
                id="pageSizeSelect"
                value={pagination.pageSize}
                onChange={(e) => table.setPageSize(Number(e.target.value))}
                className="nexus-select h-9 px-2.5 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text text-xs focus:outline-none focus:border-nexus-accent"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text font-semibold hover:border-nexus-accent/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Previous
            </button>

            <span className="tabular-nums px-1">
              Page {currentPage} of {pageCount}
            </span>

            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="h-9 px-3 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text font-semibold hover:border-nexus-accent/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* RECORD INSPECTION MODAL */}
      <Modal
        open={Boolean(selectedRecord)}
        onClose={() => setSelectedRecord(null)}
        eyebrow="RECORD INSPECTION"
        title="Event Details"
      >
        {selectedRecord && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-5 text-xs">
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Record ID</span>
                <strong className="block font-mono text-nexus-accent mt-1">
                  {selectedRecord.id}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Event Name</span>
                <strong className="block text-nexus-text mt-1">{selectedRecord.name}</strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Event Type</span>
                <strong className="block text-nexus-text mt-1">{selectedRecord.type}</strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Source</span>
                <strong className="block text-nexus-text mt-1">{selectedRecord.source}</strong>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Status</span>
                <div className="mt-1">
                  <Badge>{selectedRecord.status}</Badge>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-nexus-raised border border-nexus-border">
                <span className="block text-[10px] text-nexus-muted uppercase">Timestamp</span>
                <strong className="block text-nexus-text mt-1 tabular-nums">
                  {selectedRecord.timestamp}
                </strong>
              </div>
            </div>

            <div className="pt-3 border-t border-nexus-border flex items-center justify-between text-[11px] text-nexus-muted">
              <span>Event Record Inspection</span>
              <span className="px-2.5 py-0.5 rounded-full bg-nexus-raised border border-nexus-border">
                Read only
              </span>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
