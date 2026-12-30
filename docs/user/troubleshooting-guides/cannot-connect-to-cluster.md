# Cannot Connect to Cluster

## Symptom

<!-- Describe the problem from the user's perspective. Provide the undesirable condition or symptom that the user may want to correct. This could be an error message or an undesirable state.
-->

When I open a cluster in Busola, I see **Cluster Not Reachable**.

## Cause

- The kubeconfig is incorrect.
- The cluster is offline.
- The cluster's access control list (ACL) blocks the Busola backend. Even if the ACL allows your IP address and `kubectl` works on your computer, the hosted dashboard connects from a different address.

## Solution

1. Check your kubeconfig by running `kubectl cluster-info` with the same context. See [kubectl](https://kubernetes.io/docs/reference/kubectl/).
2. If `kubectl` can't connect either, make sure that the cluster is running and that the ACL allows your IP address. Then, choose **Retry** in the dashboard.
3. If `kubectl` works but the hosted dashboard still can't reach the cluster, the ACL is probably blocking the dashboard. The hosted dashboard doesn't have fixed IP addresses that you can add to the ACL. Instead, use one of the following options:

   - Run Busola locally on a network that the ACL allows. Follow [Busola in Docker](https://github.com/kyma-project/busola/blob/main/docs/contributor/busola-docker.md), but use `-p 8000:3001` instead of `-p 3001:3001`.
   - [Deploy Busola inside the cluster](../01-40-deploy-access-kubernetes.md#deploying-busola-in-a-kubernetes-cluster) and access it with port forwarding:

     ```bash
     kubectl port-forward --namespace "${NAMESPACE}" services/busola 8000:3001
     ```

   With both options, open `http://localhost:8000` and connect your cluster there. Use port `8000` because the default Kyma login doesn't accept `http://localhost:3001`.

> [!NOTE]
> If you expose Busola publicly, for example, with an APIRule or Ingress, users with valid credentials can access the cluster through it from any network, even if the ACL doesn't allow their IP address. To keep the ACL effective, use port forwarding instead.
