import { Screen } from "@/components/shell/Screen";

export default function WeekendLayout({ children }: LayoutProps<"/weekend/[round]">) {
  return <Screen>{children}</Screen>;
}
