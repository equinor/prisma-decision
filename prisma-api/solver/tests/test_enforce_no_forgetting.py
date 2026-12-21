import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import FastAPI

from src.routes.solver_routes import get_margins_for_project, router as solver_router
from src.routes.structure_routes import router as structure_router
from src.services.pyagrum_solver import PyagrumSolver
from src.services.solver_service import SolverService


@pytest.mark.parametrize(
    ("path", "method"),
    [
        ("/solvers/project/{project_id}/margins", "post"),
        ("/solvers/project/{project_id}", "post"),
        ("/solvers/project/{project_id}/value_of_perfect_information", "post"),
        ("/solvers/project/{project_id}/with_evidence", "post"),
        ("/solvers/project/{project_id}/decision_tree/v2", "get"),
        ("/solvers/project/{project_id}/decision_tree/v2", "post"),
        ("/solvers/project/{project_id}/partial_decision_tree/v3", "post"),
        ("/solvers/project/{project_id}/policy_table", "post"),
        ("/structure/{project_id}/partial_decision_tree/v3", "post"),
    ],
)
def test_api_exposes_enforce_no_forgetting_defaulting_to_false(
    path: str,
    method: str,
) -> None:
    app = FastAPI()
    app.include_router(solver_router)
    app.include_router(structure_router)

    parameters = app.openapi()["paths"][path][method]["parameters"]
    parameter = next(item for item in parameters if item["name"] == "enforce_no_forgetting")

    assert parameter["in"] == "query"
    assert parameter["schema"]["default"] is False


@pytest.mark.asyncio
async def test_mean_expected_utility_enforces_no_forgetting() -> None:
    solver = PyagrumSolver()
    inference_engine = MagicMock()
    inference_engine.MEU.return_value = {"mean": 42.0}
    solver.build_inference_engine = AsyncMock(return_value=inference_engine)

    result = await solver.get_mean_expected_utility(
        issues=[],
        edges=[],
        discrete_probabilities=[],
        discrete_utilities=[],
        enforce_no_forgetting=True,
    )

    assert result == 42.0
    solver.build_inference_engine.assert_awaited_once_with(
        issues=[],
        edges=[],
        discrete_probabilities=[],
        discrete_utilities=[],
        additional_arcs=None,
        enforce_no_forgetting=True,
    )


@pytest.mark.asyncio
@pytest.mark.parametrize("enforce_no_forgetting", [False, True])
async def test_solver_service_forwards_enforce_no_forgetting(
    enforce_no_forgetting: bool,
) -> None:
    with patch("src.services.solver_service.PyagrumSolver") as solver_class:
        solver = solver_class.return_value
        solver.build_inference_engine = AsyncMock()
        solver.get_margins.return_value = {}

        result = await SolverService().get_margins_pyagrum(
            issues=[],
            edges=[],
            discrete_probabilities=[],
            discrete_utilities=[],
            enforce_no_forgetting=enforce_no_forgetting,
        )

    assert result == {}
    solver.build_inference_engine.assert_awaited_once_with(
        issues=[],
        edges=[],
        discrete_probabilities=[],
        discrete_utilities=[],
        enforce_no_forgetting=enforce_no_forgetting,
    )


@pytest.mark.asyncio
async def test_solver_route_forwards_enforce_no_forgetting() -> None:
    solver_service = MagicMock()
    solver_service.get_margins_pyagrum = AsyncMock(return_value={})

    result = await get_margins_for_project(
        project_id=uuid.uuid4(),
        issues=[],
        edges=[],
        discrete_probabilities=[],
        discrete_utilities=[],
        enforce_no_forgetting=True,
        solver_service=solver_service,
    )

    assert result == {}
    solver_service.get_margins_pyagrum.assert_awaited_once_with(
        [],
        [],
        [],
        [],
        enforce_no_forgetting=True,
    )
