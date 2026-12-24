import { resolve } from '$app/paths';
import { getAdminModules } from '$lib/shared/admin-access.js';
import { BOARD_DEFINITIONS } from '$lib/shared/board.js';
import { BoardId } from '$lib/types/board.type.js';

export type NavigationLink = {
	label: string;
	href: string;
	notice?: string;
	external?: boolean;
};

export type NavigationItem = NavigationLink | { label: string; children: NavigationLink[] };

export function getAdminNavigation(permissions: Parameters<typeof getAdminModules>[0]) {
	const links = {
		clubs: { label: '동아리 관리', href: resolve('/admin/clubs') },
		offerings: { label: '개설 강의 관리', href: resolve('/admin/offerings') },
		banners: { label: '배너 관리', href: resolve('/admin/banners') },
		notifications: { label: '전체 알림', href: resolve('/admin/notifications') },
		users: { label: '사용자 관리', href: resolve('/admin/users') },
		events: { label: '이벤트 관리', href: resolve('/admin/events') }
	};
	return getAdminModules(permissions).map((id) => links[id]);
}

export function getMainNavigation(options: {
	adminPermissions: Parameters<typeof getAdminModules>[0];
	laundryUrl: string | null;
	showEvent: boolean;
}): NavigationItem[] {
	const boardLinks = [BoardId.Notice, BoardId.Free].map((boardId) => ({
		label: BOARD_DEFINITIONS[boardId].title,
		href: resolve('/boards/[boardId=board]', { boardId })
	}));

	const academicLinks: NavigationLink[] = [
		{ label: '성적·졸업', href: resolve('/academic/records') },
		{ label: '시간표', href: resolve('/academic/timetable') },
		{ label: '강의평가', href: resolve('/academic/reviews') }
	];
	const adminLinks = getAdminNavigation(options.adminPermissions);

	return [
		{ label: '게시판', children: boardLinks },
		{ label: '학사', children: academicLinks },
		{
			label: '총학',
			children: [
				{ label: '조직도', href: resolve('/council') },
				{ label: BOARD_DEFINITIONS[BoardId.Bylaw].title, href: resolve('/bylaws') },
				{ label: '청원', href: resolve('/channel/petitions') },
				{ label: '문의·건의', href: resolve('/channel/feedback') },
				{ label: '익명 제보', href: 'https://forms.gle/k68tcwkFzvnb4qM36' }
			]
		},
		{
			label: '생활',
			children: [
				{ label: '동아리 소개', href: resolve('/clubs') },
				{ label: '미니게임', href: resolve('/games') },
				{ label: '일정 조율', href: resolve('/life/meetups') },
				{
					label: '세탁실 현황',
					href: options.laundryUrl ?? `${resolve('/profile')}#personal-info`,
					external: true,
					notice: options.laundryUrl
						? undefined
						: '세탁실을 이용하려면 프로필에서 성별과 하우스를 먼저 설정해 주세요.'
				},
				{
					label: 'RC 공간 예약',
					href: 'https://docs.google.com/spreadsheets/d/1C2a9azE5e7dko6Vpmc55ww4E64sJFT1xa0--eAyoXrw/edit?gid=348777621#gid=348777621'
				},
				{
					label: 'RC 프로그램 신청',
					href: 'https://cps.kentech.ac.kr/usr/lecture/1/all/B/lectureList'
				}
			]
		},
		// 행사 기간에만 드롭다운 없이 바로 가는 칸을 둔다.
		...(options.showEvent ? [{ label: '이벤트', href: resolve('/events/pinball') }] : []),
		...(adminLinks.length ? [{ label: '관리', children: adminLinks }] : [])
	];
}
