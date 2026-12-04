import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid gap-4">
      <h1 className="text-section">운영 정보를 찾을 수 없습니다.</h1>
      <Link href="/operation">운영 CRM으로 돌아가기</Link>
    </div>
  );
}
