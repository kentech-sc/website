/** 소개는 동아리장과 동아리를 관리하는 사람(동아리연합회·관리자)만 고친다.
 * @param {{ active: boolean; leaderId: string | null } | null} club
 * @param {{ id: string; group: string }} user
 * @param {boolean} canManageClubs */
export function canEditClub(club, user, canManageClubs) {
	return !!club && club.active && (canManageClubs || isClubLeader(club, user));
}

/** @param {{ leaderId: string | null } | null} club
 * @param {{ id: string; group: string }} user */
export function isClubLeader(club, user) {
	return user.group !== 'guest' && !!club && club.leaderId === user.id;
}

/** @param {{ id: string; group: string }} user
 * @param {string | null} associationUserId
 * @param {boolean} canManageUsers */
export function canManageClub(user, associationUserId, canManageUsers) {
	return user.group !== 'guest' && (canManageUsers || associationUserId === user.id);
}
