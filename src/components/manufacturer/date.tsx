import { formatDate } from "@/lib/manufacturer/format";

export function TurkishDate({ value }: { value: number | Date }) {
  return <time dateTime={new Date(value).toISOString()}>{formatDate(value)}</time>;
}