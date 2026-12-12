"use client"

import * as React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { SearchIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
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
  toolbar?: React.ReactNode
  pageSize?: number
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
  searchPlaceholder = "Filter...",
  enableGlobalSearch = false,
  toolbar,
  pageSize = 10,
  emptyMessage = "No results.",
  emptyState,
  onRowClick,
  getRowClassName,
  className,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = React.useState("")

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table API is intentionally non-memoizable
  const table = useReactTable({
    data,
    columns,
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
    onGlobalFilterChange: setGlobalFilter,
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      columnFilters,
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
  const totalFiltered = table.getFilteredRowModel().rows.length

  return (
    <div data-slot="data-table" className={cn("space-y-3", className)}>
      {(showSearch || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border">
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
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {emptyState ?? emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {totalFiltered > pageSize || pageCount > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Showing {table.getRowModel().rows.length} of {totalFiltered} record
            {totalFiltered === 1 ? "" : "s"} · Page {currentPage} of {pageCount}
          </span>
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
      ) : null}
    </div>
  )
}

export { DataTable }
