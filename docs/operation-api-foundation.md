# 운영 CRM API 공통 기반

이 PR은 운영 화면을 만들기 위한 공통 계약·전송·결과 처리 기반이다. 고객·방·입주신청·계약 화면과 메뉴는 후속 PR에서 구현한다. 기존 API와 화면은 그대로 동작한다.

## API 등록 및 권한

`lib/api/operations.ts`의 allowlist에 배포된 API 컨트롤러 기준 23개 경로를 등록했다. 모두 `super` 관리자만 호출할 수 있다.

| 그룹          | ID        | 범위                                                                  |
| ------------- | --------- | --------------------------------------------------------------------- |
| 운영 고객     | OPC-01~03 | 목록, 상세, 등록                                                      |
| 운영 방       | OPR-01~07 | 목록, 상세, 연결 후보, 등록, 연결 변경, 운영 방·사이트 매물 기준 일정 |
| 입주신청      | OPA-01~06 | 목록, 상세, 정정, 고객 연결, 이탈, 계약 확정                          |
| 오프라인 계약 | OCT-01~07 | 상세, 등록, 수정, 취소, 정상 종료, 중도 퇴실, 보류 해제               |

기존 `/admin/contracts`와 새 `/admin/operation/contracts`는 별도다. API에서 제공하지 않는 운영 계약 전체 목록 경로를 임의로 만들지 않았다. 요청 경로의 UUID 키와 query 키는 기존 공통 builder가 제한한다. Bearer 토큰은 server-only transport에서만 설정한다. 임의 헤더 전달 기능은 추가하지 않았다.

화면의 Server Action은 기존 `runAdminMutationAction(operationId, callback)`을 사용해 same-origin 검사와 서버 세션 권한 검사를 통과한다. `createAdminMutationActionContext`는 이 wrapper 내부용이다. 브라우저 입력에서 operationId·응답 스키마·캐시 경로를 받지 않는다. 입력값은 화면별 Zod 스키마에서 검증한다.

## 등록 재시도

`OPC-03`, `OPR-04`, `OCT-02`는 `idempotencyKey`에 호출자가 관리하는 UUID가 필수다. transport는 이를 `Idempotency-Key`로 전송한다. 다른 API에 키를 붙이거나, 키가 없거나 UUID가 아니면 전송 전에 거절한다.

등록 폼은 등록 의도마다 키를 만들고 결과가 불확실한 재시도에는 같은 키·같은 본문을 유지한다. 매 전송 때 새 키를 생성하지 않는다. 같은 키로 다른 내용을 보내면 API가 `IDEMPOTENCY_KEY_REUSED`를 반환한다. 성공 후 새로운 등록을 시작할 때는 새 키를 사용한다.

기존 401 인증 갱신 재전송은 한 번만 수행하며 동일 키·본문을 유지한다. 갱신 후 현재 역할을 다시 검사하므로 super 권한을 잃었으면 재전송하지 않는다. transport는 네트워크 실패나 409를 자동 재전송하지 않는다.

## 성공 응답과 최신 버전

기존 `context.mutate()`는 `{kind:'success', message}`를 유지한다. 최신 상세·버전이 필요한 새 폼은 `context.mutateWithData()`를 사용한다. `responseSchema`는 필수이며 Zod 출력 타입이 `result.data`로 추론된다. 변환은 한 번만 실행한다. 화면으로 전달할 공개 필드만 선언한 스키마를 사용해야 한다. `z.unknown()`·passthrough 스키마로 원본 응답을 넘기지 않는다.

```ts
// 기존 runAdminMutationAction의 callback 안에서 사용한다.
return context.mutateWithData({
  pathParameters: { id: validatedInput.id },
  body: {
    expectedVersion: validatedInput.expectedVersion,
    school: validatedInput.school,
  },
  responseSchema: studentApplicationDetailSchema,
  revalidatePaths: [],
  successMessage: "저장했습니다.",
});
```

성공 결과는 `{kind:'success', message, data}`다. 폼은 data.version과 저장된 정규화 값을 다음 수정 기준으로 갱신한다. 응답은 원본 payload가 아니라 스키마 검증·필드 제거가 끝난 데이터다.

`revalidatePaths`에는 쿼리가 없는 허용된 화면 경로만 넣는다. 잘못된 경로는 저장 전에 거절한다. 새 운영 화면의 경로가 정해지면 해당 feature PR에서 `return-to.ts`, proxy·메뉴 권한과 재검증 경로를 함께 등록한다. 이 PR에서는 아직 존재하지 않는 화면 경로나 메뉴를 열지 않는다. 위 예시는 화면 캐시 무효화 없이 반환 데이터로 폼을 갱신하는 형태다.

## VERSION_CONFLICT 처리

운영 수정 10개 API의 expectedVersion은 정수 1~2147483647이며 JSON 숫자로 전송한다. input의 문자열 버전은 화면 스키마에서 숫자로 변환한다. 생략·null·0·소수·문자열 버전은 전송 전에 거절한다.

409의 code가 VERSION_CONFLICT일 때만 `current`를 파싱한다. 대상 mutation ID별 신청·방·계약 공개 상세 스키마와 요청 대상 id가 모두 맞아야 다음 결과를 화면에 전달한다.

```ts
{
  kind: "error",
  message: "다른 작업자가 수정했습니다. 최신 내용과 입력값을 비교한 뒤 다시 저장해 주세요.",
  conflict: {
    target: "application", // "room" | "contract"
    current: { /* 기존 공개 상세 전체, id와 version 포함 */ },
  },
}
```

폼은 기존 입력을 유지하고 conflict.target으로 current 타입을 좁혀 최신 정보와 비교한다. 사용자가 다시 저장할 내용을 확인한 뒤 current.version으로 재시도한다. 버전만 바꿔 자동 저장하지 않는다. current에는 최신 처리 상태·연결·계약도 포함될 수 있고 관계 경합에서는 버전 숫자가 그대로여도 충돌할 수 있다.

current가 없거나 잘못됐거나 다른 대상이면 conflict를 전달하지 않고 기존 일반 오류로 처리한다. 이때 최신 상세를 재조회해야 한다. 읽기·등록·다른 도메인·다른 409 코드의 임의 current는 전달하지 않는다. 원본 오류 message/path/cause와 crmRaw·내부 요청 키·해시·정정 보호 목록은 결과에 넣지 않는다. 고정된 중첩 객체도 선언된 필드만 보존하며 게스트 주소가 null이 아니면 해당 current를 거절한다. answers/labels는 API에서 공개하는 동적 JSON 응답이므로 그대로 보존한다.

## 검증

`npm test`는 Node 22.3+의 공식 module mock 기능을 사용한다. 테스트는 next/navigation·next/headers의 요청 컨텍스트 효과와 fetch만 격리하며, 실제 권한 검사·전송·세션 암복호화·갱신·한 번 재전송 로직을 실행한다. 운영 API를 호출하거나 실제 토큰을 사용하지 않는다.

```bash
npm ci
npm test
npx next typegen
npx tsc --noEmit
npm run lint
npm run build
```

production build는 유효한 env 설정이 필요하다. 로컬 검증에는 테스트 전용 세션·암호화 키를 사용하며 실제 비밀값을 커밋하지 않는다.
