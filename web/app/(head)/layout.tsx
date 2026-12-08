import { HeadShell } from "../../components/head-shell";

export default function HeadLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <HeadShell>{children}</HeadShell>; }
