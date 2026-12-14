<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import { SvelteURLSearchParams } from 'svelte/reactivity';

	import ReviewFilter from './_components/ReviewFilter.svelte';
	import ReviewHeader from './_components/ReviewHeader.svelte';
	import ReviewList from './_components/ReviewList.svelte';

	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import FormField from '$components/FormField.svelte';

	let { data } = $props();

	function listPath(courseId: string, professorId: string, query: string) {
		const params = new SvelteURLSearchParams();
		if (courseId) params.set('course', courseId);
		if (professorId) params.set('professor', professorId);
		if (query) params.set('query', query);
		return params.size ? (`/academic/reviews?${params}` as const) : '/academic/reviews';
	}
</script>

<section class="page">
	<ReviewHeader pageType="list" canCreateReview={data.canCreateReview} />

	<ReviewFilter
		courses={data.courses}
		professors={data.professors}
		courseIdsByProfessor={data.courseIdsByProfessor}
		selectedCourse={data.courseId}
		selectedProfessor={data.professorId}
		onFilterChange={(courseId, professorId) =>
			goto(resolve(listPath(courseId, professorId, data.query)))}
	/>

	<form method="GET" action={resolve('/academic/reviews')} role="search" class="review-search">
		{#if data.courseId}<input type="hidden" name="course" value={data.courseId} />{/if}
		{#if data.professorId}<input type="hidden" name="professor" value={data.professorId} />{/if}
		<FormField inputId="review-query" label="강의평가 검색">
			<input
				type="search"
				id="review-query"
				name="query"
				placeholder="강의명, 강의 코드, 교수명, 평가 제목"
				value={data.query}
			/>
		</FormField>
		<button class="ui-button is-primary" type="submit"><Search size="0.8rem" />검색</button>
		{#if data.query}
			<a
				class="ui-button is-secondary"
				href={resolve(listPath(data.courseId, data.professorId, ''))}>검색 지우기</a
			>
		{/if}
	</form>

	<ReviewList reviewPage={data.reviewPage} hasQuery={Boolean(data.query)} />
</section>

<style lang="scss">
	.review-search {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.6rem;
	}
	.review-search > :global(.form-field) {
		flex: 1 1 12rem;
		min-width: 0;
	}
</style>
