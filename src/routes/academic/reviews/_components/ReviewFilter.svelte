<script lang="ts">
	import type { Course } from '$lib/types/course.type.js';
	import type { Professor } from '$lib/types/professor.type.js';

	import FormField from '$components/FormField.svelte';

	let {
		courses,
		professors,
		courseIdsByProfessor,
		selectedCourse,
		selectedProfessor,
		onFilterChange
	}: {
		courses: Course[];
		professors: Professor[];
		courseIdsByProfessor: Record<string, string[]>;
		selectedCourse: string;
		selectedProfessor: string;
		onFilterChange: (courseId: string, professorId: string) => void;
	} = $props();

	// 교수를 고르면 그 교수가 담당한 적 있는 강의만 남긴다.
	const availableCourses = $derived.by(() => {
		if (!selectedProfessor) return courses;
		const courseIds = new Set(courseIdsByProfessor[selectedProfessor] ?? []);
		return courses.filter((course: Course) => courseIds.has(course.id));
	});

	function changeProfessor(professorId: string) {
		const courseId =
			!professorId || courseIdsByProfessor[professorId]?.includes(selectedCourse)
				? selectedCourse
				: '';
		onFilterChange(courseId, professorId);
	}
</script>

<div class="filter">
	<FormField inputId="professor" label="교수">
		<select
			id="professor"
			value={selectedProfessor}
			onchange={(event) => changeProfessor(event.currentTarget.value)}
		>
			<option value="">전체</option>
			{#each professors as professor (professor.id)}
				<option value={professor.id}>{professor.name} 교수님</option>
			{/each}
		</select>
	</FormField>

	<FormField inputId="course" label="강의">
		<select
			id="course"
			value={selectedCourse}
			onchange={(event) => onFilterChange(event.currentTarget.value, selectedProfessor)}
		>
			<option value="">전체</option>
			{#each availableCourses as course (course.id)}
				<option value={course.id}>[{course.id}] {course.name}</option>
			{/each}
		</select>
	</FormField>
</div>

<style lang="scss">
	.filter {
		display: flex;

		gap: 1rem;
		width: 100%;

		// 옵션 글자 길이와 무관하게 두 칸이 항상 절반씩 차지하도록 고정한다.
		& > :global(*) {
			flex: 1 1 0;
			min-width: 0;
		}
	}
</style>
