"use client"

import * as React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  RowSelectionState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { ExportDropdownButton, exportDataset } from "@/components/dashboard/shared/export-dropdown-button"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchKey?: string
  searchPlaceholder?: string
  enableGlobalSearch?: boolean
  enableColumnVisibility?: boolean
  enableRowSelection?: boolean
  onExportCsv?: () => void
  toolbar?: React.ReactNode
  pageSize?: number
  pageSizeOptions?: number[]
  emptyMessage?: string
  emptyState?: React.ReactNode
  onRowClick?: (row: TData) => void
  getRowClassName?: (row: TData) => string | undefined
  className?: string
}

function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = "Search...",
  enableGlobalSearch = false,
  enableColumnVisibility = true,
  enableRowSelection = false,
  onExportCsv,
  toolbar,
  pageSize = 10,
  pageSizeOptions = [10, 20, 50],
  emptyMessage = "No results.",
  emptyState,
  onRowClick,
  getRowClassName,
  className,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [globalFilter, setGlobalFilter] = React.useState("")

  const allColumns = React.useMemo<ColumnDef<TData, TValue>[]>(() => {
    if (!enableRowSelection) return columns
    const selectCol: ColumnDef<TData, TValue> = {
      id: "_select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(Boolean(v))}
          onClick={(e) => e.stopPropagation()}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    }
    return [selectCol, ...columns]
  }, [columns, enableRowSelection])

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table API is intentionally non-memoizable
  const table = useReactTable({
    data,
    columns: allColumns,
    initialState: {
      pagination: {
        pageSize,
      },
    },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: setGlobalFilter,
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      ...(enableGlobalSearch ? { globalFilter } : {}),
    },
  })

  const showSearch = Boolean(searchKey) || enableGlobalSearch
  const searchValue = enableGlobalSearch
    ? globalFilter
    : ((searchKey ? (table.getColumn(searchKey)?.getFilterValue() as string) : "") ?? "")

  const handleSearchChange = (value: string) => {
    if (enableGlobalSearch) {
      setGlobalFilter(value)
    } else if (searchKey) {
      table.getColumn(searchKey)?.setFilterValue(value)
    }
    table.setPageIndex(0)
  }

  const pageCount = Math.max(1, table.getPageCount())
  const currentPage = table.getState().pagination.pageIndex + 1
  const currentPageSize = table.getState().pagination.pageSize
  const totalFiltered = table.getFilteredRowModel().rows.length
  const selectedCount = table.getFilteredSelectedRowModel().rows.length
  const startItem = totalFiltered === 0 ? 0 : (currentPage - 1) * currentPageSize + 1
  const endItem = Math.min(currentPage * currentPageSize, totalFiltered)

  return (
    <div data-slot="data-table" className={cn("space-y-3", className)}>
      {(showSearch || toolbar || enableColumnVisibility || onExportCsv) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {showSearch && (
              <InputGroup className="h-9 w-full sm:max-w-xs">
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  placeholder={searchPlaceholder}
                  value={searchValue}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="text-sm"
                />
                {searchValue ? (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      aria-label="Clear search"
                      onClick={() => handleSearchChange("")}
                    >
                      <XIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                ) : null}
              </InputGroup>
            )}
            {toolbar}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onExportCsv && (
              <ExportDropdownButton
                onCustomExport={(format) => {
                  if (format === "csv") {
                    onExportCsv()
                    return
                  }
                  const exportCols = table
                    .getVisibleLeafColumns()
                    .filter((c) => c.id !== "_select" && c.id !== "actions" && c.id !== "payload")
                  const headers = exportCols.map((c) => c.id.replace(/_/g, " ").toUpperCase())
                  const rows = table.getFilteredRowModel().rows.map((r) =>
                    exportCols.map((c) => {
                      const val = r.getValue(c.id)
                      if (val == null) return ""
                      if (typeof val === "object") return JSON.stringify(val)
                      return String(val)
                    })
                  )
                  exportDataset(
                    {
                      fileName: "prakalp-table-export",
                      title: "Prakalp Data Export",
                      headers,
                      rows,
                    },
                    format
                  )
                }}
              />
            )}
            {enableColumnVisibility && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
                    <SlidersHorizontalIcon className="size-3.5" />
                    Customize
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel className="text-xs">Toggle columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {table
                    .getAllColumns()
                    .filter((column) => column.getCanHide())
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize text-xs"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
                      >
                        {column.id.replace(/_/g, " ")}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(
                    onRowClick && "cursor-pointer",
                    getRowClassName?.(row.original)
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={allColumns.length} className="h-24 text-center text-muted-foreground">
                  {emptyState ?? emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span>
            {selectedCount > 0 ? `${selectedCount} selected · ` : ""}
            {startItem}–{endItem} of {totalFiltered} item{totalFiltered === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span>Rows per page</span>
            <Select
              value={String(currentPageSize)}
              onValueChange={(v) => table.setPageSize(Number(v))}
            >
              <SelectTrigger className="h-7 w-16 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)} className="text-xs">
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault()
                    if (table.getCanPreviousPage()) table.previousPage()
                  }}
                  aria-disabled={!table.getCanPreviousPage()}
                  tabIndex={table.getCanPreviousPage() ? undefined : -1}
                  className={cn(!table.getCanPreviousPage() && "pointer-events-none opacity-50")}
                />
              </PaginationItem>
              {Array.from({ length: pageCount })
                .slice(Math.max(0, currentPage - 2), Math.min(pageCount, currentPage + 1))
                .map((_, offset) => {
                  const pageIdx = Math.max(0, currentPage - 2) + offset
                  return (
                    <PaginationItem key={pageIdx}>
                      <PaginationLink
                        href="#"
                        isActive={pageIdx + 1 === currentPage}
                        onClick={(e) => {
                          e.preventDefault()
                          table.setPageIndex(pageIdx)
                        }}
                      >
                        {pageIdx + 1}
                      </PaginationLink>
                    </PaginationItem>
                  )
                })}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault()
                    if (table.getCanNextPage()) table.nextPage()
                  }}
                  aria-disabled={!table.getCanNextPage()}
                  tabIndex={table.getCanNextPage() ? undefined : -1}
                  className={cn(!table.getCanNextPage() && "pointer-events-none opacity-50")}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>
    </div>
  )
}

export { DataTable }
