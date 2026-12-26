"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { decode } from "@/lib/share";
import Comparator from "./Comparator";

type Props = ComponentProps<typeof Comparator>;

/** 공유 링크(?cars=…&region=…&km=…)를 읽어 계산기를 채운다.
 *  주소 값은 브라우저에서만 알 수 있어서 Suspense 안에서 읽고, 미리 만든 HTML에는 빈 계산기(fallback)가 들어간다. */
export default function SharedComparator(props: Props) {
  return (
    <Suspense fallback={<Comparator {...props} />}>
      <FromLink {...props} />
    </Suspense>
  );
}

function FromLink(props: Props) {
  const sp = useSearchParams();
  const s = decode(new URLSearchParams(sp.toString()), props.cars, props.regions);
  if (!s.picks.length && !s.region) return <Comparator {...props} />;
  const region = s.region ?? props.initialRegion;
  return (
    <Comparator
      {...props}
      initialPicks={s.picks.length ? s.picks : undefined}
      initialRegion={region}
      initialKm={s.picks.length && region ? s.km : null}
      draftKm={s.km} // 지역이 아직 없으면 결과로 바로 가지 않고, 하루 거리 칸의 처음 값으로만(질문 페이지에서 고른 거리)
      initialRoad={s.road}
      initialStn={s.stn}
    />
  );
}
