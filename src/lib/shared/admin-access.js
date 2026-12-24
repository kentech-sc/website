/** @param {{canManageClubs: boolean, canManageUsers: boolean, canManageOfferings: boolean, canSendPush: boolean, canManageBanner: boolean, canManageEvent: boolean}} permissions
 * @returns {Array<'clubs' | 'offerings' | 'banners' | 'notifications' | 'users' | 'events'>} */
export function getAdminModules(permissions) {
	/** @type {ReturnType<typeof getAdminModules>} */
	const modules = [];
	if (permissions.canManageClubs) modules.push('clubs');
	if (permissions.canManageOfferings) modules.push('offerings');
	if (permissions.canManageBanner) modules.push('banners');
	if (permissions.canSendPush) modules.push('notifications');
	if (permissions.canManageUsers) modules.push('users');
	if (permissions.canManageEvent) modules.push('events');
	return modules;
}

/** @param {Parameters<typeof getAdminModules>[0]} permissions */
export function canAccessAdmin(permissions) {
	return getAdminModules(permissions).length > 0;
}
