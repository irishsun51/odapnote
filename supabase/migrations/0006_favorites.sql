-- 즐겨찾기: favorited_at 한 컬럼으로 플래그+날짜 겸용
-- null = 즐겨찾기 아님, 값 있으면 즐겨찾기 + 등록 시각(최신순 정렬·개수 제한용)
alter table problems add column favorited_at timestamptz;

create index problems_favorited_at_idx on problems (favorited_at desc) where favorited_at is not null;
