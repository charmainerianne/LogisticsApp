from django.shortcuts import render
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Order, RiderProfile
from .serializers import OrderSerializer, RiderProfileSerializer

# Create your views here.
@api_view(['GET'])
def get_pending_orders(requests):
    """ Fetch all pending order requests """
    orders = Order.objects.filter(status='PENDING').order_by('-created_at')
    serializer = OrderSerializer(orders, many=True)
    return Response(serializer.data)

@api_view(['POST'])
def accept_order(request, order_id):
    """ Accept order request """
    try:
        order = Order.objects.get(id=order_id, status='PENDING')
        order.status = 'ACCEPTED'
        # Pwede mag add rider logic ari, if naa
        order.save()
        return Response({'message': 'Order accepted successfully!', 'order_id': order_id}, status=status.HTTP_200_OK)
    except Order.DoesNotExist:
        return Response({'error': 'Order not found or already accepted.'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
def update_rider_location(request):
    """ Update rider GPS location """
    rider_id = request.data.get('rider_id')
    lat = request.data.get('latitude')
    lng = request.data.get('longitude')

    try:
        rider = RiderProfile.objects.get(id=rider_id)
        rider.current_latitude = lat
        rider.current_longitude = lng
        rider.save()
        return Response({'message': 'Location updated'}, status=status.HTTP_200_OK)
    except Order.DoesNotExist:
        return Response({'error': 'Rider not found.'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
def update_order_status(request, order_id):
    """ Update order status """
    new_status = request.data.get('status')

    if new_status not in ['ACCEPTED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']:
        return Response({'error': 'Invalid status provided.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        order = Order.objects.get(id=order_id)
        order.status = new_status
        order.save()
        return Response({
            'message': f'Order status updated to {new_status}',
            'order_id': order.id,
            'status': order.status
        }, status=status.HTTP_200_OK)
    except Order.DoesNotExist:
        return Response({'error', 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)