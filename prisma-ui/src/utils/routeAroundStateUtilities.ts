import { InfluenceEdgePoint as Point } from './convertToInfluenceEdges';
import { getSegmentLength } from './getSegmentLength';

type Box = { left: number; right: number; top: number; bottom: number };
type Obstacle = { body: Box; utility?: Box };

// Leave room for rounded bends and the arc's hover target.
const clearance = 16;

const crosses = ([x, y]: Point, [endX, endY]: Point, box: Box) => {
	// Intersect the segment's horizontal and vertical intervals inside the box.
	let enter = 0;
	let exit = 1;
	const clip = (start: number, end: number, low: number, high: number) => {
		if (start === end) return start > low && start < high;
		const a = (low - start) / (end - start);
		const b = (high - start) / (end - start);
		enter = Math.max(enter, Math.min(a, b));
		exit = Math.min(exit, Math.max(a, b));
		return enter < exit;
	};
	return clip(x, endX, box.left, box.right) && clip(y, endY, box.top, box.bottom);
};

const getObstacle = ({ body, utility }: Obstacle) => {
	const left = Math.min(body.left, utility?.left ?? body.left) - clearance;
	const right = Math.max(body.right, utility?.right ?? body.right) + clearance;
	const top = body.top - clearance;
	const bottom = (utility?.bottom ?? body.bottom) + clearance;
	const cx = (body.left + body.right) / 2;
	const cy = (body.top + body.bottom) / 2;
	// Approach the painted shape at right angles. Its bottom belongs to the Utility arc.
	const ports: [Point, Point][] = [
		[
			[body.right, cy],
			[right, cy],
		],
		[
			[body.left, cy],
			[left, cy],
		],
		[
			[cx, body.top],
			[cx, top],
		],
	];
	if (!utility)
		ports.push([
			[cx, body.bottom],
			[cx, bottom],
		]);
	const corners: Point[] = [
		[left, top],
		[right, top],
		[right, bottom],
		[left, bottom],
	];
	return { left, right, top, bottom, corners, ports };
};

export const createUtilityRouter = (nodes: Map<string, Obstacle>) => {
	const obstacles = new Map(Array.from(nodes, ([id, node]) => [id, getObstacle(node)]));
	const boxes = [...obstacles.values()];
	const corners = boxes.flatMap(box => box.corners);
	const utilities = [...nodes.values()].flatMap(({ body, utility }) =>
		utility
			? [
					{
						left: utility.left - clearance,
						right: utility.right + clearance,
						top: body.bottom,
						bottom: utility.bottom + clearance,
					},
				]
			: [],
	);

	return (points: Point[], source: string, target: string) => {
		const from = obstacles.get(source);
		const to = obstacles.get(target);
		if (
			!from ||
			!to ||
			!points.some((p, i) => i > 0 && utilities.some(box => crosses(points[i - 1], p, box)))
		)
			return points;

		// Find the shortest clear path between ports via visible obstacle corners.
		const ends = new Map(to.ports.map(([anchor, port]) => [port, anchor]));
		const remaining = new Set([...corners, ...ends.keys()]);
		const pending = new Map<Point, { distance: number; path: Point[] }>();
		for (const [anchor, port] of from.ports) {
			pending.set(port, { distance: getSegmentLength(anchor, port), path: [anchor, port] });
		}
		while (pending.size) {
			const [point, current] = [...pending].reduce((a, b) =>
				a[1].distance <= b[1].distance ? a : b,
			);
			const end = ends.get(point);
			if (end) return [...current.path, end];
			pending.delete(point);
			remaining.delete(point);
			for (const next of remaining) {
				const distance = current.distance + getSegmentLength(point, next);
				if (distance >= (pending.get(next)?.distance ?? Infinity)) continue;
				if (boxes.some(box => crosses(point, next, box))) continue;
				pending.set(next, { distance, path: [...current.path, next] });
			}
		}
		throw new Error(`No clear arc around generated Utilities from ${source} to ${target}`);
	};
};
